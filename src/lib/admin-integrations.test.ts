import assert from 'node:assert/strict';
import test from 'node:test';
import { ApiError } from './api.ts';
import { SUPPORTED_MVP_COMMIT } from './backend-version.ts';
import { normalizeAdminSettings, saveAdminSettings, settingsDraft, settingsPatch } from './admin-settings.ts';
import { completeUpload, fetchMedia, normalizeMedia, prepareUpload, rememberUpload, uploadMedia, validateImage } from './admin-media.ts';
import { fetchResource, resourceFields, resourceQuery, normalizeResourceList, resourceDraft, resourcePayload, ResourceMutationUncertain, saveResource } from './admin-resources.ts';
import { hydrateGallery, serializeGallery } from './gallery.ts';
import { hydrateServiceContent, serializeServiceContent } from './service-content.ts';

const id = '550e8400-e29b-41d4-a716-446655440010';
const id2 = '550e8400-e29b-41d4-a716-446655440011';
const date = '2026-12-26T00:00:00Z';
const pagination = { page: 1, limit: 20, total: 1, totalPages: 1 };
const category = { id, slug: 'devices', nameAr: 'أجهزة', nameEn: 'Devices', parentId: null, isActive: true, sortOrder: 0, createdAt: date, updatedAt: date, _count: { products: 0, children: 0 } };
const settings = { id, createdAt: date, updatedAt: date, storeNameAr: 'متجر', storeNameEn: 'Store', storeDescriptionAr: null, storeDescriptionEn: 'Text', usdToSypRate: 100, phone: null, whatsapp: null, email: null, addressAr: null, addressEn: null, facebook: null, instagram: null };

test('resource forms share writable fields and defer record order to the server', () => {
  const names = { categories: 'nameAr', brands: 'name', 'use-case-tags': 'nameAr', offers: 'titleAr', banners: 'titleAr', services: 'nameAr' } as const;
  const fields = { name: 'Example', nameAr: 'مثال', nameEn: 'Example', titleAr: 'عرض', titleEn: 'Offer', kind: 'HERO',
    productId: id, mediaId: id2, priceUsdCents: '1000', startsAt: '2027-01-01T00:00:00Z', endsAt: '2027-01-02T00:00:00Z',
    descriptionAr: 'وصف', descriptionEn: 'Description', sortOrder: '0' };
  for (const kind of Object.keys(names) as Array<keyof typeof names>) {
    assert.deepEqual(resourceFields[kind].filter(field => field.createOnly).map(field => field.key), kind === 'offers' ? ['productId'] : []);
    assert.ok(resourceFields[kind].every(field => field.key !== 'sortOrder'));
    const post = resourcePayload(kind, { ...resourceDraft(kind), ...fields })!;
    assert.ok(!Object.hasOwn(post, 'sortOrder'));
    const item = { ...post, id, updatedAt: date, sortOrder: 37 };
    const patch = resourcePayload(kind, { ...resourceDraft(kind, item), [names[kind]]: 'Updated', sortOrder: '0' }, item);
    assert.deepEqual(patch, { id, expectedUpdatedAt: date, [names[kind]]: 'Updated' });
  }
});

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
  assert.deepEqual(resourcePayload('use-case-tags', newTag), { slug: 'gaming', nameAr: 'ألعاب', nameEn: 'Gaming', categoryIds: [id, id2], isActive: false });
  newTag.categoryIds = `${id},${id}`; assert.throws(() => resourcePayload('use-case-tags', newTag));
});

test('taxonomy and service creation derives a stable slug per draft and never renames existing URLs', () => {
  for (const kind of ['categories','brands','use-case-tags','services'] as const) {
    const fields = kind === 'brands' ? { name:'علامة عربية' } : {
      nameAr:'خدمة عربية', nameEn:'Example', descriptionAr:'وصف', descriptionEn:'Description' };
    const draft = Object.assign(resourceDraft(kind), fields);
    const payload = resourcePayload(kind,draft)!;
    assert.match(String(payload.slug), /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert.equal(resourcePayload(kind,draft)!.slug, payload.slug);
    assert.notEqual(resourcePayload(kind,Object.assign(resourceDraft(kind),fields))!.slug,payload.slug);
    assert.ok(!('__slugSeed' in payload));
    const item = {...payload,id,slug:'published-link',updatedAt:date};
    const field = kind === 'brands' ? 'name' : 'nameAr';
    assert.deepEqual(resourcePayload(kind,{...resourceDraft(kind,item),[field]:'اسم جديد',slug:'ignored'},item),
      {id,expectedUpdatedAt:date,[field]:'اسم جديد'});
  }
});

test('offer, banner and service payloads use only documented fields and validate required input', () => {
  const offer = resourceDraft('offers'); Object.assign(offer, { productId: id, titleAr: 'عرض', titleEn: 'Offer', priceUsdCents: '1234', startsAt: '2027-01-01T00:00:00Z', endsAt: '2027-01-02T00:00:00Z' });
  assert.deepEqual(resourcePayload('offers', offer), { isEnabled: false, isExclusive: false, productId: id, titleAr: 'عرض', titleEn: 'Offer', priceUsdCents: 1234, startsAt: '2027-01-01T00:00:00Z', endsAt: '2027-01-02T00:00:00Z' });
  offer.endsAt = '2026-01-01T00:00:00Z'; assert.throws(() => resourcePayload('offers', offer));
  const banner = resourceDraft('banners'); Object.assign(banner, { kind: 'HERO', titleAr: 'عنوان', titleEn: 'Title', mediaId: id, destinationUrl: '/offers' });
  assert.deepEqual(resourcePayload('banners', banner), { isActive: false, kind: 'HERO', titleAr: 'عنوان', titleEn: 'Title', mediaId: id, destinationUrl: '/offers' });
  banner.destinationUrl = 'https://example.com'; assert.throws(() => resourcePayload('banners', banner));
  const service = resourceDraft('services'); Object.assign(service, { slug: 'repair', nameAr: 'صيانة', nameEn: 'Repair', descriptionAr: 'وصف', descriptionEn: 'Description' });
  assert.deepEqual(resourcePayload('services', service), { isActive: false, isFeatured: false, slug: 'repair', nameAr: 'صيانة', nameEn: 'Repair', descriptionAr: 'وصف', descriptionEn: 'Description' });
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

test('taxonomy archive rechecks the release on every attempt and preserves reference conflicts', async (context) => {
  const reviewed = '9fd944caf246eb821b17c4eaea9adc3ad96c18fa';
  let commit = reviewed;
  let referenced = false;
  const calls: string[] = [];
  context.mock.method(globalThis, 'fetch', async (url: string | URL | Request, init?: RequestInit) => {
    const path = new URL(String(url)).pathname;
    calls.push(`${init?.method ?? 'GET'} ${path}`);
    if (path === '/api/version') return Response.json({ source: 'VERCEL_GIT_COMMIT_SHA', commit });
    assert.equal(path, '/api/admin/taxonomy/categories');
    assert.equal(init?.method, 'PATCH');
    assert.equal(init.credentials, 'include');
    assert.deepEqual(JSON.parse(String(init.body)), { id, expectedUpdatedAt: date, isActive: false });
    return referenced
      ? Response.json({ requestId: id2, error: { code: 'TAXONOMY_REFERENCED', message: 'Referenced' } }, { status: 409 })
      : Response.json({ requestId: id2, data: { item: {
        ...category, descriptionAr: null, descriptionEn: null, imageUrl: null, imagePublicId: null,
        isActive: false, updatedAt: '2026-12-29T12:00:00Z',
      } } });
  });
  const draft = { ...resourceDraft('categories', category), isActive: false };
  const archive = () => saveResource('categories', draft, category);
  await archive();
  for (commit of [reviewed.slice(0, 7), reviewed.slice(0, -1) + 'b']) {
    await assert.rejects(archive, /version is not verified/);
  }
  commit = reviewed;
  referenced = true;
  await assert.rejects(archive, (e: unknown) => e instanceof ApiError &&
    e.status === 409 && e.code === 'TAXONOMY_REFERENCED' && e.requestId === id2);
  assert.deepEqual(calls, [
    'GET /api/version', 'PATCH /api/admin/taxonomy/categories',
    'GET /api/version', 'GET /api/version',
    'GET /api/version', 'PATCH /api/admin/taxonomy/categories',
  ]);
});

test('settings rate uses the deployed integer range and nullable address and social fields clear independently', () => {
  const item = { ...settings, addressAr: 'عنوان', instagram: 'https://example.com/store' };
  const draft = settingsDraft(item);
  assert.deepEqual(settingsPatch(item, { ...draft, addressAr: '', instagram: '', usdToSypRate: '2147483647' }),
    { id, expectedUpdatedAt: date, addressAr: null, instagram: null, usdToSypRate: 2147483647 });
  for (const usdToSypRate of ['0', '1.5', '1e2', '2147483648']) assert.throws(() => settingsPatch(item, { ...draft, usdToSypRate }));
  assert.throws(() => normalizeAdminSettings({ item: { ...item, updatedAt: '2026-12-26' } }));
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
  const item = { id, createdAt: date, updatedAt: date, highlights: [], workflowSteps: [], images: [], shortDescriptionEn: null, shortDescriptionAr: null, slug: 'repair', nameAr: 'صيانة', nameEn: 'Repair', descriptionAr: 'وصف', descriptionEn: 'Description', isActive: false, isFeatured: false, sortOrder: 0 };
  const draft = resourceDraft('services', item); const calls: Array<{ url: string; init?: RequestInit }> = [];
  context.mock.method(globalThis, 'fetch', async (url: string | URL | Request, init?: RequestInit) => { calls.push({ url: String(url), init }); return String(url).endsWith('/api/version') ? new Response(JSON.stringify({ source: 'VERCEL_GIT_COMMIT_SHA', commit: SUPPORTED_MVP_COMMIT })) : new Response(JSON.stringify({ data: { item } })); });
  await saveResource('services', draft, item, { items: [] }, { highlights: [{ titleAr: 'ميزة', titleEn: 'Feature', descriptionAr: '', descriptionEn: '' }] });
  assert.deepEqual(JSON.parse(String(calls[1].init?.body)), { id, expectedUpdatedAt: date, galleryConfiguration: { items: [] }, highlights: [{ titleAr: 'ميزة', titleEn: 'Feature', descriptionAr: '', descriptionEn: '' }] });
});

test('taxonomy creation submits the displayed visibility for every kind', () => {
  for (const kind of ['categories', 'brands', 'use-case-tags'] as const) {
    const draft = { ...resourceDraft(kind), slug: 'example', name: 'Example', nameAr: 'مثال', nameEn: 'Example' };
    for (const isActive of [false, true]) {
      const payload = resourcePayload(kind, { ...draft, isActive })!;
      assert.equal(payload.isActive, isActive);
      assert.equal('name' in payload, kind === 'brands');
      assert.equal('nameAr' in payload, kind !== 'brands');
    }
  }
});

test('taxonomy associations detach explicitly, preserve unchanged sets and reject invalid hierarchy', () => {
  const rootDraft = resourceDraft('categories', category);
  assert.deepEqual(resourcePayload('categories', { ...rootDraft, parentId: id2 }, category), { id, expectedUpdatedAt: date, parentId: id2 });
  const child = { ...category, parentId: id2 };
  const draft = resourceDraft('categories', child);
  assert.deepEqual(resourcePayload('categories', { ...draft, parentId: '' }, child), { id, expectedUpdatedAt: date, parentId: null });
  assert.throws(() => resourcePayload('categories', { ...draft, parentId: id }, child), /parentId/);
  assert.equal(resourcePayload('categories', { ...draft, sortOrder: '' }, child), null);
  const tag = { ...category, categoryIds: [id, id2] };
  const tags = resourceDraft('use-case-tags', tag);
  assert.equal(resourcePayload('use-case-tags', { ...tags, categoryIds: [id2, id].join(', ') }, tag), null);
  assert.deepEqual(resourcePayload('use-case-tags', { ...tags, categoryIds: '' }, tag), { id, expectedUpdatedAt: date, categoryIds: [] });
});

test('only an identical file in the same owner/API scope reuses an unresolved upload key', async () => {
  function png(last: number) { return new File([new Uint8Array([137,80,78,71,13,10,26,10,last])], 'same.png', { type: 'image/png', lastModified: 1 }); }
  const attempt = await prepareUpload(png(1), 'media-a');
  rememberUpload({ ...attempt, block: 'MEDIA_UPLOAD_PENDING' });
  const reopened = await prepareUpload(png(1), 'media-a');
  assert.equal(reopened.key, attempt.key);
  assert.equal(reopened.block, 'MEDIA_UPLOAD_PENDING');
  assert.notEqual((await prepareUpload(png(2), 'media-a')).key, attempt.key);
  assert.notEqual((await prepareUpload(png(1), 'media-b')).key, attempt.key);
  completeUpload(attempt.slot);
  assert.notEqual((await prepareUpload(png(1), 'media-a')).key, attempt.key);
});

test('upload replay and fresh success process the documented receipt and reject incomplete success', async (context) => {
  const file = new File([new Uint8Array([255,216,255])], 'a.jpg', { type: 'image/jpeg' });
  const item = { id, publicId: 'managed/a', url: 'https://example.com/a.jpg', mimeType: file.type, sizeBytes: 3 };
  let status = 201; let record: unknown = item; let writes = 0;
  context.mock.method(globalThis, 'fetch', async (url: string | URL | Request, init?: RequestInit) => {
    if (String(url).endsWith('/api/version')) return new Response(JSON.stringify({ source: 'VERCEL_GIT_COMMIT_SHA', commit: SUPPORTED_MVP_COMMIT }));
    writes++; assert.equal(init?.credentials, 'include');
    assert.deepEqual([...((init?.body as FormData).keys())], ['file']);
    return new Response(JSON.stringify({ data: { item: record }, requestId: 'trace' }), { status });
  });
  assert.deepEqual(await uploadMedia(file, id), item);
  status = 200; assert.deepEqual(await uploadMedia(file, id), item);
  record = { ...item, url: null }; await assert.rejects(uploadMedia(file, id), { requestId: 'trace' });
  await assert.rejects(uploadMedia(file, 'not-a-uuid'));
  assert.equal(writes, 3);
});

test('file signatures, 3 MiB boundary and media pagination are enforced before network access', async (context) => {
  const bytes = new Uint8Array(3 * 1024 * 1024);
  bytes.set([82,73,70,70,0,0,0,0,87,69,66,80]);
  await validateImage(new File([bytes], 'a.webp', { type: 'image/webp' }));
  const mock = context.mock.method(globalThis, 'fetch', async () => { throw new Error('Unexpected request'); });
  for (const file of [new File([bytes, 'x'], 'big.webp', { type: 'image/webp' }), new File([bytes], 'bad.jpg', { type: 'image/jpeg' }), new File([], 'empty.png', { type: 'image/png' })]) {
    await assert.rejects(uploadMedia(file, id));
  }
  await assert.rejects(fetchMedia(10001));
  assert.equal(mock.mock.calls.length, 0);
});

test('a replacement media ID cannot stand in for an owned image still referenced by a variant', () => {
  const original = hydrateGallery([{ id, alt: { ar: null, en: null } }])!;
  assert.throws(() => serializeGallery(original, [{ key: 'replacement', mediaId: id, altAr: null, altEn: null }], [id]), /variant still uses/);
});

test('offer windows require a real calendar day and an explicit zone; ordering compares instants', () => {
  const offer = { ...resourceDraft('offers'), productId: id, titleAr: 'عرض', titleEn: 'Offer', priceUsdCents: '101',
    startsAt: '2028-02-29T23:30:00+03:00', endsAt: '2028-02-29T21:00:00Z' };
  assert.equal(resourcePayload('offers', offer)?.startsAt, offer.startsAt);
  assert.equal(resourcePayload('offers', offer)?.priceUsdCents, 101);
  for (const startsAt of ['2027-02-29T12:00:00Z', '2028-02-30T12:00:00Z', '2028-02-29T12:00:00', '2028-02-29T24:00:00Z']) {
    assert.throws(() => resourcePayload('offers', { ...offer, startsAt }), /startsAt/);
  }
  assert.throws(() => resourcePayload('offers', { ...offer, endsAt: ' 2028-02-29T20:30:00Z ' }), /endsAt/);
  assert.throws(() => resourcePayload('offers', { ...offer, priceUsdCents: '1.01' }), /priceUsdCents/);
});

test('offer creation uses a single credentialed POST and propagates server-side price, overlap and variant restrictions', async (context) => {
  const draft = { ...resourceDraft('offers'), productId: id2, titleAr: 'عرض', titleEn: 'Offer', priceUsdCents: '199',
    startsAt: '2027-01-01T00:00:00Z', endsAt: '2027-01-02T00:00:00Z' };
  let code = ''; let writes = 0;
  context.mock.method(globalThis, 'fetch', async (url: string | URL | Request, init?: RequestInit) => {
    if (String(url).endsWith('/api/version')) return new Response(JSON.stringify({ commit: SUPPORTED_MVP_COMMIT, source: 'VERCEL_GIT_COMMIT_SHA' }));
    writes++;
    assert.equal(new URL(String(url)).pathname, '/api/admin/offers');
    assert.equal(init?.credentials, 'include');
    assert.equal(init?.method, 'POST');
    const payload = JSON.parse(String(init?.body));
    assert.deepEqual(payload, { isEnabled: false, isExclusive: false, productId: id2, titleAr: 'عرض', titleEn: 'Offer', priceUsdCents: 199, startsAt: draft.startsAt, endsAt: draft.endsAt });
    if (code) return new Response(JSON.stringify({ error: { code, message: 'Rejected' } }), { status: code === 'INVALID_OFFER' ? 400 : 409 });
    return new Response(JSON.stringify({ data: { item: { ...payload, id, descriptionAr: null, descriptionEn: null, isEnabled: false,
      isExclusive: false, state: 'DISABLED', sortOrder: 0, createdAt: date, updatedAt: date } } }), { status: 201 });
  });
  await saveResource('offers', draft);
  for (code of ['INVALID_OFFER', 'OFFER_OVERLAP', 'VARIANT_OFFER_CONFLICT']) {
    await assert.rejects(saveResource('offers', draft), (error: unknown) => error instanceof ApiError && error.code === code);
  }
  assert.equal(writes, 4);
});

test('banner metadata and lifecycle edits preserve the current image, and obsolete order inputs never change the stored order', () => {
  const item = { id, updatedAt: date, imagePublicId: 'existing/banner', isActive: true, sortOrder: 5 };
  const draft = resourceDraft('banners', item);
  assert.deepEqual(resourcePayload('banners', { ...draft, isActive: false, destinationUrl: '/services' }, item),
    { id, expectedUpdatedAt: date, isActive: false, destinationUrl: '/services' });
  for (const kind of ['offers', 'banners', 'services'] as const) {
    assert.equal(resourcePayload(kind, { ...resourceDraft(kind, item), sortOrder: '0' }, item), null);
  }
});

test('service JSON containing unrecognized row data stays read-only while unrelated fields remain editable', () => {
  const legacy = [{ titleAr: 'فحص', titleEn: 'Check', descriptionAr: '', descriptionEn: '', legacyId: 42 }];
  assert.equal(hydrateServiceContent(legacy), undefined);
  const item = { id, updatedAt: date, isFeatured: false, highlights: legacy };
  assert.deepEqual(resourcePayload('services', { ...resourceDraft('services', item), isFeatured: true }, item),
    { id, expectedUpdatedAt: date, isFeatured: true });
});

test('banner save retains an uncertain outcome for incomplete receipts and mismatched record IDs', async (context) => {
  const item = { id, createdAt: date, updatedAt: date, sortOrder: 0, kind: 'PROMO', titleAr: 'بانر', titleEn: 'Banner',
    isActive: false, subtitleAr: null, subtitleEn: null, imageUrl: 'https://example.com/b.jpg', imagePublicId: 'banner',
    destinationUrl: null, destinationLabelAr: null, destinationLabelEn: null };
  let receipt: unknown;
  let writes = 0;
  context.mock.method(globalThis, 'fetch', async (url: string | URL | Request, init?: RequestInit) => {
    if (String(url).endsWith('/api/version')) return new Response(JSON.stringify({ commit: SUPPORTED_MVP_COMMIT, source: 'VERCEL_GIT_COMMIT_SHA' }));
    assert.equal(init?.method, 'PATCH'); writes++;
    return new Response(JSON.stringify({ data: { item: receipt }, requestId: 'trace' }));
  });
  for (receipt of [{ id, updatedAt: date }, { ...item, id: id2 }]) {
    await assert.rejects(saveResource('banners', { ...resourceDraft('banners', item), isActive: true }, item),
      (e: unknown) => e instanceof ResourceMutationUncertain && e.requestId === 'trace');
  }
  assert.equal(writes, 2);
});

test('resource and media management lists request seven records and preserve independent picker limits', async context => {
  for (const kind of ['categories','brands','use-case-tags','offers','banners','services'] as const) {
    const params=new URLSearchParams(resourceQuery(kind,2));
    assert.equal(params.get('limit'),'7');
    assert.equal(params.get('page'),'2');
  }
  const limits: string[]=[];
  context.mock.method(globalThis,'fetch',async (url: RequestInfo | URL)=>{
    const params=new URL(String(url)).searchParams;
    limits.push(params.get('limit')!);
    return new Response(JSON.stringify({data:{items:[],pagination:{page:1,total:0,totalPages:0,limit:Number(params.get('limit'))}}}));
  });
  await fetchMedia(1);
  await fetchMedia(1,undefined,5);
  assert.deepEqual(limits,['7','5']);
});

test('direct gallery uploads validate the whole selection first and reuse the key after an ambiguous POST', async context => {
  const { uploadGalleryBatch } = await import('./gallery-upload.ts');
  const file = new File([new Uint8Array([137,80,78,71,13,10,26,10])], 'inline.png', {type:'image/png'});
  const invalid = new File(['invalid'], 'bad.png', {type:'image/png'});
  const receipt = {id, publicId:'gallery/fixture', url:'https://example.com/file.png', mimeType:file.type, sizeBytes:file.size};
  const keys: string[] = [];
  const images: string[] = [];
  const receipts = new Map();
  let failPost = true, failRead = true;
  const calls: string[] = [];
  context.mock.method(globalThis,'fetch',async (url: string, init?: RequestInit) => {
    const path = new URL(url);
    calls.push(path.pathname);
    if (path.pathname === '/api/version') return Response.json({source:'VERCEL_GIT_COMMIT_SHA',commit:SUPPORTED_MVP_COMMIT});
    assert.equal(path.pathname, '/api/admin/media');
    assert.equal(init?.credentials, 'include');
    if (init?.method === 'POST') {
      keys.push((init.headers as Record<string,string>)['Idempotency-Key']);
      assert.ok(init.body instanceof FormData);
      if (failPost) throw new Error('lost response');
      return Response.json({data:{item:receipt}}, {status:200});
    }
    assert.equal(path.searchParams.get('limit'),'5');
    if (failRead) throw new Error('read interrupted');
    return Response.json({data:{items:[{...receipt,status:'READY',createdAt:date,updatedAt:date}],pagination:{...pagination,limit:5}}});
  });
  const run = (files:File[], remaining=5) => uploadGalleryBatch(files,'inline-retry',remaining,images,receipts,
    new AbortController().signal,()=>{},media=>images.push(media.id));
  await assert.rejects(run([file],0),/GALLERY_FULL/);
  await assert.rejects(run([file,invalid]),/signature/);
  await assert.rejects(run([file,file]),/GALLERY_DUPLICATE/);
  assert.equal(calls.length,0);
  await assert.rejects(run([file]));
  failPost=false;
  await assert.rejects(run([file]));
  assert.deepEqual(images,[]);
  assert.equal(keys.length,2); assert.equal(keys[0],keys[1]);
  failRead=false;
  await run([file]);
  assert.deepEqual(images,[id]);
  await assert.rejects(run([file]),/GALLERY_DUPLICATE/);
  assert.equal(keys.length,2);
});

test('separate upload selections share the five image gallery limit before any excess upload',async context=>{
  const { uploadGalleryBatch }=await import('./gallery-upload.ts');
  const ids=['existing-1','existing-2','existing-3'];
  const receipts=new Map();
  let posts=0;
  const media=(n:number)=>({id:'550e8400-e29b-41d4-a716-44665544000'+n,publicId:'fixture/'+n,url:'https://example.com/'+n,
    status:'READY',sizeBytes:9,mimeType:'image/png',createdAt:date,updatedAt:date});
  context.mock.method(globalThis,'fetch',async(url:string,init?:RequestInit)=>{
    if(new URL(url).pathname==='/api/version') return Response.json({source:'VERCEL_GIT_COMMIT_SHA',commit:SUPPORTED_MVP_COMMIT});
    if(init?.method==='POST') return Response.json({data:{item:media(++posts)}},{status:201});
    return Response.json({data:{items:[media(posts)],pagination}});
  });
  const add=(...values:number[])=>uploadGalleryBatch(values.map(n=>new File([new Uint8Array([137,80,78,71,13,10,26,10,n])],n+'.png',{type:'image/png'})),
    'capacity-test',5-ids.length,ids,receipts,new AbortController().signal,()=>{},row=>ids.push(row.id));
  await add(1);
  await assert.rejects(add(2,3),/GALLERY_FULL/);
  assert.equal(posts,1);
  await add(2);
  await assert.rejects(add(3),/GALLERY_FULL/);
  assert.equal(ids.length,5);
  assert.equal(posts,2);
});

test('pending uploads stop a batch, retain earlier READY selections and block another POST',async context=>{
  const {uploadGalleryBatch}=await import('./gallery-upload.ts');
  const files=[0,1,2].map(n=>new File([new Uint8Array([137,80,78,71,13,10,26,10,n])],n+'.png',{type:'image/png'}));
  const receipt={id,publicId:'media/first',url:'https://example.com/one.png',sizeBytes:9,mimeType:'image/png'};
  const ready:string[]=[];let posts=0;
  context.mock.method(globalThis,'fetch',async(url:string,init?:RequestInit)=>{
    if(new URL(url).pathname==='/api/version') return Response.json({source:'VERCEL_GIT_COMMIT_SHA',commit:SUPPORTED_MVP_COMMIT});
    if(init?.method==='POST') {
      posts++;
      return posts===1 ? Response.json({data:{item:receipt}},{status:201}) :
        Response.json({error:{code:'MEDIA_UPLOAD_PENDING',message:'Pending'}},{status:503});
    }
    return Response.json({data:{items:[{...receipt,status:'READY',createdAt:date,updatedAt:date}],pagination}});
  });
  const cache=new Map();
  const run=(batch:File[])=>uploadGalleryBatch(batch,'inline-pending',5,ready,cache,new AbortController().signal,()=>{},media=>ready.push(media.id));
  await assert.rejects(run(files));
  assert.deepEqual(ready,[id]);
  await assert.rejects(run([files[1]]),/MEDIA_UPLOAD_PENDING/);
  assert.equal(posts,2);
});
