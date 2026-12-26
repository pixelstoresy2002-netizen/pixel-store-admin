import assert from 'node:assert/strict';
import test from 'node:test';
import { ApiError } from './api.ts';
import { SUPPORTED_MVP_COMMIT } from './backend-version.ts';
import { normalizeAdminSettings, saveAdminSettings, settingsDraft, settingsPatch } from './admin-settings.ts';
import { normalizeMedia, uploadMedia, validateImage } from './admin-media.ts';
import { fetchResource, normalizeResourceList, resourceDraft, resourcePayload, ResourceMutationUncertain, saveResource } from './admin-resources.ts';
import { hydrateGallery, serializeGallery } from './gallery.ts';
import { hydrateServiceContent, serializeServiceContent } from './service-content.ts';

const id = '550e8400-e29b-41d4-a716-446655440010';
const id2 = '550e8400-e29b-41d4-a716-446655440011';
const date = '2026-12-26T00:00:00Z';
const pagination = { page: 1, limit: 20, total: 1, totalPages: 1 };
const category = { id, slug: 'devices', nameAr: 'أجهزة', nameEn: 'Devices', parentId: null, isActive: true, sortOrder: 0, createdAt: date, updatedAt: date, _count: { products: 0, children: 0 } };
const settings = { id, createdAt: date, updatedAt: date, storeNameAr: 'متجر', storeNameEn: 'Store', storeDescriptionAr: null, storeDescriptionEn: 'Text', usdToSypRate: 100, phone: null, whatsapp: null, email: null, addressAr: null, addressEn: null, facebook: null, instagram: null };

test('taxonomy responses and payloads preserve IDs, version, and omitted associations', () => {
  assert.equal(normalizeResourceList('categories', { kind: 'categories', items: [category], pagination }).items[0].id, id);
  assert.throws(() => normalizeResourceList('categories', { kind: 'brands', items: [category], pagination }));
  assert.throws(() => normalizeResourceList('categories', { kind: 'categories', items: [{ ...category, _count: null }], pagination }));
  const draft = resourceDraft('categories', category); draft.nameEn = 'New name';
  assert.deepEqual(resourcePayload('categories', draft, category), { id, expectedUpdatedAt: date, nameEn: 'New name' });
  const clearImage = resourceDraft('categories', category); clearImage.__clearMedia = true;
  assert.deepEqual(resourcePayload('categories', clearImage, category), { id, expectedUpdatedAt: date, mediaId: null });
  clearImage.mediaId = id2; assert.throws(() => resourcePayload('categories', clearImage, category));
  const newTag = resourceDraft('use-case-tags'); Object.assign(newTag, { slug: 'gaming', nameAr: 'ألعاب', nameEn: 'Gaming', categoryIds: `${id},${id2}` });
  assert.deepEqual(resourcePayload('use-case-tags', newTag), { slug: 'gaming', nameAr: 'ألعاب', nameEn: 'Gaming', categoryIds: [id, id2] });
  newTag.categoryIds = `${id},${id}`; assert.throws(() => resourcePayload('use-case-tags', newTag));
});

test('offer, banner and service payloads use only documented fields and validate required input', () => {
  const offer = resourceDraft('offers'); Object.assign(offer, { productId: id, titleAr: 'عرض', titleEn: 'Offer', priceUsdCents: '1234', startsAt: '2027-01-01T00:00:00Z', endsAt: '2027-01-02T00:00:00Z' });
  assert.deepEqual(resourcePayload('offers', offer), { productId: id, titleAr: 'عرض', titleEn: 'Offer', priceUsdCents: 1234, startsAt: '2027-01-01T00:00:00Z', endsAt: '2027-01-02T00:00:00Z' });
  offer.endsAt = '2026-01-01T00:00:00Z'; assert.throws(() => resourcePayload('offers', offer));
  const banner = resourceDraft('banners'); Object.assign(banner, { kind: 'HERO', titleAr: 'عنوان', titleEn: 'Title', mediaId: id, destinationUrl: '/offers' });
  assert.deepEqual(resourcePayload('banners', banner), { kind: 'HERO', titleAr: 'عنوان', titleEn: 'Title', mediaId: id, destinationUrl: '/offers' });
  banner.destinationUrl = 'https://example.com'; assert.throws(() => resourcePayload('banners', banner));
  const service = resourceDraft('services'); Object.assign(service, { slug: 'repair', nameAr: 'صيانة', nameEn: 'Repair', descriptionAr: 'وصف', descriptionEn: 'Description' });
  assert.deepEqual(resourcePayload('services', service), { slug: 'repair', nameAr: 'صيانة', nameEn: 'Repair', descriptionAr: 'وصف', descriptionEn: 'Description' });
});

test('resource writes verify the configured release first and never retry a mutation', async (context) => {
  const draft = resourceDraft('categories'); Object.assign(draft, { slug: 'devices', nameAr: 'أجهزة', nameEn: 'Devices' });
  const calls: Array<{ url: string; method?: string; body?: string }> = [];
  let compatible = false;
  context.mock.method(globalThis, 'fetch', async (url: string | URL | Request, init?: RequestInit) => { calls.push({ url: String(url), method: init?.method, body: typeof init?.body === 'string' ? init.body : undefined });
    if (String(url).endsWith('/api/version')) return new Response(JSON.stringify({ commit: compatible ? SUPPORTED_MVP_COMMIT : null, source: 'VERCEL_GIT_COMMIT_SHA' }));
    return new Response(JSON.stringify({ error: { code: 'TAXONOMY_CONFLICT', message: 'Conflict' } }), { status: 409 }); });
  await assert.rejects(saveResource('categories', draft)); assert.equal(calls.length, 1);
  compatible = true;
  await assert.rejects(saveResource('categories', draft), (e: unknown) => e instanceof ApiError && e.status === 409);
  assert.equal(calls.filter((call) => call.method === 'POST').length, 1);
  assert.match(calls[2].url, /\/api\/admin\/taxonomy\/categories$/);
});

test('settings validation preserves nullable data and produces minimal versioned PATCH', () => {
  const item = normalizeAdminSettings({ item: settings });
  const draft = settingsDraft(item);
  assert.equal(settingsPatch(item, draft), null);
  draft.storeDescriptionEn = ''; draft.usdToSypRate = '120';
  assert.deepEqual(settingsPatch(item, draft), { id, expectedUpdatedAt: date, storeDescriptionEn: null, usdToSypRate: 120 });
  draft.facebook = 'javascript:alert(1)'; assert.throws(() => settingsPatch(item, draft));
  assert.throws(() => normalizeAdminSettings({ item: { ...settings, phone: undefined } }));
});

test('settings rejects incompatible deployment before writing and surfaces concurrency conflict', async (context) => {
  const draft = settingsDraft(settings); draft.phone = '123'; let compatible = false; let writes = 0;
  context.mock.method(globalThis, 'fetch', async (url: string | URL | Request, init?: RequestInit) => {
    if (String(url).endsWith('/api/version')) return new Response(JSON.stringify({ source: 'VERCEL_GIT_COMMIT_SHA', commit: compatible ? SUPPORTED_MVP_COMMIT : null }));
    if (init?.method === 'PATCH') writes++;
    return new Response(JSON.stringify({ error: { code: 'SETTINGS_CONFLICT', message: 'Conflict' } }), { status: 409 });
  });
  await assert.rejects(saveAdminSettings(settings, draft)); assert.equal(writes, 0);
  compatible = true; await assert.rejects(saveAdminSettings(settings, draft), (e: unknown) => e instanceof ApiError && e.code === 'SETTINGS_CONFLICT'); assert.equal(writes, 1);
  assert.equal(draft.phone, '123');
});

test('gallery preserves owned IDs, explicit order and variant image references', () => {
  const initial = hydrateGallery([{ id, alt: { ar: null, en: 'Image' } }])!;
  const draft = [...initial, { key: 'new', mediaId: id2, altAr: null, altEn: null }];
  assert.deepEqual(serializeGallery(initial, draft), { items: [{ id, altAr: null, altEn: 'Image' }, { mediaId: id2, altAr: null, altEn: null }] });
  assert.throws(() => serializeGallery(initial, [], [id]));
  assert.throws(() => serializeGallery(initial, [initial[0], initial[0]]));
  assert.equal(hydrateGallery(undefined), undefined);
});

test('media validates signature, size, status and sends one idempotent multipart request', async (context) => {
  const file = new File([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])], 'sample.png', { type: 'image/png' });
  await validateImage(file);
  await assert.rejects(validateImage(new File(['bad'], 'bad.png', { type: 'image/png' })));
  const media = { id, publicId: 'media', url: null, mimeType: 'image/png', sizeBytes: 8, status: 'PENDING', createdAt: date, updatedAt: date };
  assert.equal(normalizeMedia({ items: [media], pagination }).items[0].status, 'PENDING');
  assert.throws(() => normalizeMedia({ items: [{ ...media, status: 'UNKNOWN' }], pagination }));
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  context.mock.method(globalThis, 'fetch', async (url: string | URL | Request, init?: RequestInit) => { calls.push({ url: String(url), init }); return String(url).endsWith('/api/version') ? new Response(JSON.stringify({ source: 'VERCEL_GIT_COMMIT_SHA', commit: SUPPORTED_MVP_COMMIT })) : new Response(JSON.stringify({ data: { item: { id, publicId: 'media', url: 'https://example.com/a.png', mimeType: 'image/png', sizeBytes: 8 } } }), { status: 201 }); });
  await uploadMedia(file, id2);
  assert.equal(calls[1].init?.method, 'POST'); assert.equal((calls[1].init?.headers as Record<string, string>)['Idempotency-Key'], id2); assert.ok(calls[1].init?.body instanceof FormData);
});

test('resource reads use the authenticated central client', async (context) => {
  const mock = context.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({ data: { kind: 'categories', items: [category], pagination } })));
  assert.equal((await fetchResource('categories', 1)).items[0].id, id);
  assert.equal(mock.mock.calls[0].arguments[1]?.credentials, 'include');
});

test('unknown create outcomes fail closed without automatic retry', async (context) => {
  const draft = resourceDraft('categories'); Object.assign(draft, { slug: 'devices', nameAr: 'أجهزة', nameEn: 'Devices' }); let writes = 0;
  context.mock.method(globalThis, 'fetch', async (url: string | URL | Request, init?: RequestInit) => {
    if (String(url).endsWith('/api/version')) return new Response(JSON.stringify({ source: 'VERCEL_GIT_COMMIT_SHA', commit: SUPPORTED_MVP_COMMIT }));
    if (init?.method === 'POST') writes++;
    return new Response(JSON.stringify({ data: {} }), { status: 201 });
  });
  await assert.rejects(saveResource('categories', draft), ResourceMutationUncertain);
  assert.equal(writes, 1);
});

test('service content validates bilingual arrays and does not fabricate malformed legacy data', () => {
  assert.equal(hydrateServiceContent(null), undefined);
  const item = { titleAr: 'عنوان', titleEn: 'Title', descriptionAr: '', descriptionEn: '' };
  const rows = hydrateServiceContent([item])!;
  assert.deepEqual(serializeServiceContent(rows, false), [item]);
  assert.throws(() => serializeServiceContent(rows, true));
  assert.deepEqual(serializeServiceContent([], true), []);
  assert.equal(hydrateServiceContent([{ ...item, titleAr: null }]), undefined);
});

test('service content and gallery changes preserve unrelated fields in a versioned PATCH', async (context) => {
  const item = { id, updatedAt: date, slug: 'repair', nameAr: 'صيانة', nameEn: 'Repair', descriptionAr: 'وصف', descriptionEn: 'Description', isActive: false, isFeatured: false, sortOrder: 0 };
  const draft = resourceDraft('services', item); const calls: Array<{ url: string; init?: RequestInit }> = [];
  context.mock.method(globalThis, 'fetch', async (url: string | URL | Request, init?: RequestInit) => { calls.push({ url: String(url), init }); return String(url).endsWith('/api/version') ? new Response(JSON.stringify({ source: 'VERCEL_GIT_COMMIT_SHA', commit: SUPPORTED_MVP_COMMIT })) : new Response(JSON.stringify({ data: { item: { id, updatedAt: date } } })); });
  await saveResource('services', draft, item, { items: [] }, { highlights: [{ titleAr: 'ميزة', titleEn: 'Feature', descriptionAr: '', descriptionEn: '' }] });
  assert.deepEqual(JSON.parse(String(calls[1].init?.body)), { id, expectedUpdatedAt: date, galleryConfiguration: { items: [] }, highlights: [{ titleAr: 'ميزة', titleEn: 'Feature', descriptionAr: '', descriptionEn: '' }] });
});
