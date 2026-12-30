import assert from 'node:assert/strict';
import test from 'node:test';

import { attributeSourceStatus, buildAttributeConfiguration, buildPatchPayload, draftFromProduct, emptyProductDraft, productErrorMessage, ProductSaveError, saveProductDraft } from './product-editor.ts';
import type { AdminProduct } from '../types/api.ts';

const id = '550e8400-e29b-41d4-a716-446655440010';
const associationId = '550e8400-e29b-41d4-a716-446655440011';
const definitionId = '550e8400-e29b-41d4-a716-446655440012';
const valueId = '550e8400-e29b-41d4-a716-446655440013';
const secondAssociationId = '550e8400-e29b-41d4-a716-446655440014';
const secondDefinitionId = '550e8400-e29b-41d4-a716-446655440015';
const secondValueId = '550e8400-e29b-41d4-a716-446655440016';
const updatedAt = '2026-12-14T12:00:00.000Z';

const attribute = { id: associationId, definitionId, valueId,
  name: { ar: 'الاتصال', en: 'Connectivity' }, value: { ar: 'لاسلكي', en: 'Wireless' },
  sortOrder: 0, createdAt: updatedAt, updatedAt };
const secondAttribute = { id: secondAssociationId, definitionId: secondDefinitionId, valueId: secondValueId,
  name: { ar: 'الواجهة', en: null }, value: { ar: 'USB 3.2', en: null },
  sortOrder: 1, createdAt: updatedAt, updatedAt };

const product: AdminProduct = {
  id, sku: 'LEGACY_1', slug: 'pixel-one', name: { ar: 'منتج', en: 'منتج' },
  description: { ar: 'وصف', en: 'وصف' }, condition: 'NEW', isActive: false,
  stockStatus: 'IN_STOCK', priceUsdCents: 12345, updatedAt,
  category: { id: '550e8400-e29b-41d4-a716-446655440020', slug: 'devices', name: { ar: 'أجهزة', en: 'Devices' } },
  brand: { id: '550e8400-e29b-41d4-a716-446655440021', slug: 'pixel', name: 'Pixel' },
  variants: { enabled: false, axisName: null, representative: null, items: [] },
  attributes: [attribute, secondAttribute], images: [],
};

test('hydrates structured attributes with stable association, definition, and value IDs', () => {
  assert.equal(attributeSourceStatus(product), 'ready');
  const draft = draftFromProduct(product);
  assert.deepEqual(draft.attributes, [
    { key: associationId, id: associationId, definitionId, valueId, nameAr: 'الاتصال', nameEn: 'Connectivity', valueAr: 'لاسلكي', valueEn: 'Wireless' },
    { key: secondAssociationId, id: secondAssociationId, definitionId: secondDefinitionId, valueId: secondValueId, nameAr: 'الواجهة', nameEn: '', valueAr: 'USB 3.2', valueEn: '' },
  ]);
  assert.equal(buildPatchPayload(product, draft), null);
});

test('attribute PATCH sends ordered references and text while preserving existing association IDs', () => {
  const draft = draftFromProduct(product);
  draft.attributes = [
    { ...draft.attributes[1] },
    { ...draft.attributes[0] },
    { key: 'new', nameAr: 'الذاكرة', nameEn: 'Memory', valueAr: '16 غيغابايت', valueEn: '16 GB' },
    { key: 'reference', definitionId: '550e8400-e29b-41d4-a716-446655440040', valueId: '550e8400-e29b-41d4-a716-446655440041', nameAr: 'اللون', nameEn: '', valueAr: 'أزرق', valueEn: '' },
  ];
  assert.deepEqual(buildAttributeConfiguration(product, draft), { items: [
      { id: secondAssociationId, definitionId: secondDefinitionId, valueId: secondValueId, sortOrder: 0 },
      { id: associationId, definitionId, valueId, sortOrder: 1 },
      { nameAr: 'الذاكرة', nameEn: 'Memory', valueAr: '16 غيغابايت', valueEn: '16 GB', sortOrder: 2 },
      { definitionId: '550e8400-e29b-41d4-a716-446655440040', valueId: '550e8400-e29b-41d4-a716-446655440041', sortOrder: 3 },
    ], createMissing: false });
  draft.attributeCreateMissing = true;
  assert.equal(buildAttributeConfiguration(product, draft).createMissing, true);
});

test('removing an association omits its ID and never sends definition/value CRUD fields', () => {
  const draft = draftFromProduct(product);
  draft.attributes = [draft.attributes[1]];
  assert.deepEqual(buildAttributeConfiguration(product, draft), {
    items: [{ id: secondAssociationId, definitionId: secondDefinitionId, valueId: secondValueId, sortOrder: 0 }], createMissing: false,
  });
  assert.deepEqual(buildAttributeConfiguration(product, { ...draft, attributes: [] }), { items: [], createMissing: false });
});

test('required values, lengths, duplicate names, and foreign IDs fail before persistence', () => {
  const draft = draftFromProduct(product);
  draft.attributes[0].valueAr = '';
  assert.throws(() => buildAttributeConfiguration(product, draft), /Arabic attribute value/);
  draft.attributes[0].valueAr = 'لاسلكي';
  draft.attributes.push({ key: 'new', nameAr: ' الاتصال ', nameEn: '', valueAr: 'سلكي', valueEn: '' });
  assert.throws(() => buildAttributeConfiguration(product, draft), /Duplicate attribute name/);
  draft.attributes.pop();
  draft.attributes[0].nameAr = 'م'.repeat(81);
  assert.throws(() => buildAttributeConfiguration(product, draft), /maximum 80/);
  draft.attributes[0].nameAr = 'الاتصال';
  draft.attributes[0].id = '550e8400-e29b-41d4-a716-446655440099';
  assert.throws(() => buildAttributeConfiguration(product, draft), /no longer belongs/);
});

test('existing shared English labels cannot be edited alone or through a mismatched reference', () => {
  const draft = draftFromProduct(product);
  draft.attributes[0].valueEn = 'Changed';
  assert.throws(() => buildAttributeConfiguration(product, draft), /canonical labels/);
  draft.attributes[0].valueEn = 'Wireless';
  draft.attributes[0].definitionId = secondDefinitionId;
  assert.throws(() => buildAttributeConfiguration(product, draft), /reference IDs changed/);
});

test('extraSpecs and unknown legacy data stay outside attribute PATCH and unrelated edits', () => {
  const legacy = { ...product, extraSpecs: { legacyPort: 'RS-232', unknown: { nested: true } } };
  const draft = draftFromProduct(legacy);
  draft.nameAr = 'منتج جديد';
  assert.deepEqual(buildPatchPayload(legacy, draft), { id, expectedUpdatedAt: updatedAt, nameAr: 'منتج جديد' });
  assert.deepEqual(legacy.extraSpecs, { legacyPort: 'RS-232', unknown: { nested: true } });
});

test('older API or malformed attribute references remain read-only without blocking metadata edits', () => {
  const legacy = { ...product, attributes: undefined };
  assert.equal(attributeSourceStatus(legacy), 'unavailable');
  const draft = draftFromProduct(legacy);
  assert.equal(draft.attributes.length, 0);
  assert.deepEqual(buildPatchPayload(legacy, { ...draft, nameAr: 'منتج جديد' }), { id, expectedUpdatedAt: updatedAt, nameAr: 'منتج جديد' });
  draft.attributes.push({ key: 'new', nameAr: 'الذاكرة', nameEn: '', valueAr: '16', valueEn: '' });
  assert.throws(() => buildPatchPayload(legacy, draft), /Attribute editing is unavailable/);
  const malformed = { ...product, attributes: [{ ...attribute, definitionId: 'bad-id' }] };
  assert.equal(attributeSourceStatus(malformed), 'malformed');
  assert.deepEqual(buildPatchPayload(malformed, { ...draftFromProduct(malformed), nameAr: 'منتج جديد' }), { id, expectedUpdatedAt: updatedAt, nameAr: 'منتج جديد' });
  assert.throws(() => buildAttributeConfiguration(malformed, draft), /incomplete attribute IDs/);
});

test('attribute changes omit unrelated data and are blocked before mutation without deployment verification', async () => {
  const variant = { id: '550e8400-e29b-41d4-a716-446655440030', value: '64 GB', priceUsdCents: 800,
    stockStatus: 'IN_STOCK' as const, imageId: null, imageUrl: null, sortOrder: 0, isActive: true };
  const configured = { ...product, extraSpecs: { legacy: 'keep' }, variants: { enabled: true, axisName: 'Capacity', representative: null, items: [variant] } };
  const draft = draftFromProduct(configured);
  draft.attributes.reverse();
  const patch = buildPatchPayload(configured, draft)!;
  assert.ok(patch.attributeConfiguration);
  assert.equal('variantConfiguration' in patch, false);
  assert.equal('extraSpecs' in patch, false);
  assert.equal(patch.expectedUpdatedAt, updatedAt);
  let calls = 0;
  await assert.rejects(saveProductDraft(configured, draft, async () => { calls++; return configured; }), /extraSpecs/);
  assert.equal(calls, 0);
  assert.deepEqual(configured.variants?.items, [variant]);
  assert.deepEqual(configured.extraSpecs, { legacy: 'keep' });
});

test('new-product attributes are blocked before POST; API validation and conflicts remain actionable', async () => {
  const draft = { ...emptyProductDraft(), attributes: [{ key: 'new', nameAr: 'الذاكرة', nameEn: '', valueAr: '16', valueEn: '' }] };
  let mutations = 0;
  await assert.rejects(saveProductDraft(undefined, draft, async () => { mutations++; return product; }), ProductSaveError);
  assert.equal(mutations, 0);
  assert.match(productErrorMessage(Object.assign(new Error('Invalid attribute'), { code: 'INVALID_ATTRIBUTE', status: 400 })), /conflicting English translations/);
  assert.match(productErrorMessage(Object.assign(new Error('Conflict'), { code: 'PRODUCT_CONFLICT', status: 409 })), /Refresh before retrying/);
});

test('blocked attribute changes keep the unsaved rows without calling the API', async () => {
  const draft = draftFromProduct(product);
  draft.attributes.reverse();
  let mutations = 0;
  let failure: ProductSaveError | undefined;
  try { await saveProductDraft(product, draft, async () => {
    mutations++;
    throw Object.assign(new Error('Attribute association identifiers are invalid.'), { code: 'INVALID_ATTRIBUTE', status: 400, requestId: 'attribute-request-id' });
  }); } catch (error) { if (error instanceof ProductSaveError) failure = error; else throw error; }
  assert.equal(mutations, 0);
  assert.deepEqual(failure?.draft, draft);
  assert.equal(failure?.product, product);
  assert.match(failure?.message ?? '', /Attribute editing is unavailable/);
});

test('attribute serializer enforces the documented 40-item limit', () => {
  const draft = draftFromProduct(product);
  draft.attributes = Array.from({ length: 40 }, (_, i) => ({ key: String(i), nameAr: `اسم ${i}`, nameEn: '', valueAr: 'قيمة', valueEn: '' }));
  assert.equal(buildAttributeConfiguration(product, draft).items.length, 40);
  draft.attributes.push({ key: '41', nameAr: 'آخر', nameEn: '', valueAr: 'قيمة', valueEn: '' });
  assert.throws(() => buildAttributeConfiguration(product, draft), /at most 40/);
});

test('verified writes send one complete versioned PATCH, preserving variant and extraSpecs fields by omission', async () => {
  const configured = { ...product, extraSpecs: { legacy: 'keep' } };
  const draft = draftFromProduct(configured);
  draft.attributes = [];
  const calls: unknown[] = [];
  await saveProductDraft(configured, draft, async (method, payload) => { calls.push({ method, payload }); return configured; }, undefined, undefined, async () => true);
  assert.deepEqual(calls, [{ method: 'PATCH', payload: { id, expectedUpdatedAt: updatedAt, attributeConfiguration: { items: [], createMissing: false } } }]);
  assert.deepEqual(configured.extraSpecs, { legacy: 'keep' });
  assert.equal(buildPatchPayload(configured, draftFromProduct(configured)), null);
});

test('selecting a different value retains the association ID and definition ID', () => {
  const draft = draftFromProduct(product);
  const nextValueId = '550e8400-e29b-41d4-a716-446655440042';
  draft.attributes[0] = { ...draft.attributes[0], valueId: nextValueId, valueAr: 'سلكي', valueEn: 'Wired' };
  assert.deepEqual(buildAttributeConfiguration(product, draft).items[0], { id: associationId, definitionId, valueId: nextValueId, sortOrder: 0 });
});

test('verified attribute validation and concurrency failures retain the draft and request details', async () => {
  const draft = draftFromProduct(product);
  draft.attributes.reverse();
  for (const code of ['INVALID_ATTRIBUTE', 'PRODUCT_CONFLICT']) {
    const reason = Object.assign(new Error('Rejected'), { code, status: code === 'PRODUCT_CONFLICT' ? 409 : 400, requestId: 'req-id' });
    await assert.rejects(saveProductDraft(product, draft, async () => { throw reason; }, undefined, undefined, async () => true),
      (error: unknown) => error instanceof ProductSaveError && error.draft === draft && error.reason === reason && error.message.includes('req-id'));
  }
});

test('duplicate canonical definitions and incomplete reference IDs are rejected', () => {
  const draft = draftFromProduct(product);
  draft.attributes.push({ key: 'duplicate', definitionId, valueId: secondValueId, nameAr: 'تعريف آخر', nameEn: '', valueAr: 'قيمة', valueEn: '' });
  assert.throws(() => buildAttributeConfiguration(product, draft), /only once/);
  draft.attributes.pop();
  draft.attributes.push({ key: 'invalid', definitionId, nameAr: 'آخر', nameEn: '', valueAr: 'قيمة', valueEn: '' });
  assert.throws(() => buildAttributeConfiguration(product, draft), /valid attribute definition/);
});

test('unverified combined attribute and variant changes block the entire PATCH', async () => {
  const visible = { ...product, isActive: true };
  const draft = draftFromProduct(visible);
  draft.isActive = false;
  draft.variantsEnabled = true;
  draft.axisName = 'Size';
  draft.variants = [{ key: 'new', value: 'Large', priceUsd: '1.00', stockStatus: 'IN_STOCK', imageId: '', isActive: true }];
  draft.attributes.reverse();
  let mutations = 0;
  await assert.rejects(saveProductDraft(visible, draft, async () => { mutations++; return visible; }), /extraSpecs/);
  assert.equal(mutations, 0);
});

test('a public variant family accepts an attribute-only PATCH and retains its visibility', async () => {
  const visible = { ...product, isActive: true, extraSpecs: { port: 'USB' },
    variants: { enabled: true, axisName: 'Size', representative: null, items: [
      { id, value: 'Small', priceUsdCents: 250, stockStatus: 'IN_STOCK' as const, imageId: null, imageUrl: null, sortOrder: 0, isActive: true },
    ] } };
  const draft = draftFromProduct(visible);
  draft.attributes = [];
  const writes: unknown[] = [];
  await saveProductDraft(visible, draft, async (method, payload) => { writes.push({ method, payload }); return visible; }, undefined, undefined, async () => true);
  assert.deepEqual(writes, [{ method: 'PATCH', payload: { id, expectedUpdatedAt: updatedAt, attributeConfiguration: { items: [], createMissing: false } } }]);
});

test('text value selection keeps the existing association and explicitly controls creation', () => {
  const draft = draftFromProduct(product);
  draft.attributes[0] = { ...draft.attributes[0], valueId: undefined, valueAr: 'جديد', valueEn: '' };
  for (const createMissing of [false, true]) {
    const configuration = buildAttributeConfiguration(product, { ...draft, attributeCreateMissing: createMissing });
    assert.equal(configuration.createMissing, createMissing);
    assert.deepEqual(configuration.items[0], { id: associationId, nameAr: attribute.name.ar, nameEn: attribute.name.en, valueAr: 'جديد', sortOrder: 0 });
  }
  draft.attributes[0].nameAr = 'مختلف';
  assert.throws(() => buildAttributeConfiguration(product, draft), /reference IDs changed/);
});

test('an uncreated product keeps all drafted specifications and never sends a partial creation', async () => {
  for (const variantFamily of [false, true]) {
    for (const specs of [
      { attributes: draftFromProduct(product).attributes },
      { laptopSpecs: { processor: 'CPU', memory: null, storage: null, display: null } },
    ]) {
      const draft = { ...emptyProductDraft(), variantsEnabled: variantFamily, ...specs };
      let writes = 0;
      await assert.rejects(saveProductDraft(undefined, draft, async () => { writes++; return product; }),
        (error: unknown) => error instanceof ProductSaveError && error.draft === draft && !error.created);
      assert.equal(writes, 0);
    }
  }
});

test('overlapping device and shared fields retain both records and can be cleared independently', () => {
  const laptopSpecs = { processor: null, memory: '16 GB', storage: null, display: null };
  const row = { ...attribute, name: { ar: 'الذاكرة', en: 'RAM' } };
  const item = { ...product, attributes: [row], laptopSpecs };
  const draft = draftFromProduct(item);
  assert.equal(buildPatchPayload(item, draft), null);
  assert.deepEqual(buildPatchPayload(item, { ...draft, laptopSpecs: { ...laptopSpecs, memory: null } }),
    { id, expectedUpdatedAt: updatedAt, laptopSpecs: { memory: null } });
  assert.deepEqual(buildPatchPayload(item, { ...draft, attributes: [] }),
    { id, expectedUpdatedAt: updatedAt, attributeConfiguration: { items: [], createMissing: false } });
  const deviceOnly = { ...item, attributes: [] };
  assert.throws(() => buildPatchPayload(deviceOnly, draft), /association ID|device field/);
  assert.throws(() => buildPatchPayload(deviceOnly, { ...draftFromProduct(deviceOnly), attributes: [
    { key: 'new', nameAr: 'الذاكرة', nameEn: 'Memory', valueAr: '32 GB', valueEn: '' },
  ] }), /device field/);
});

test('matching translated Arabic identities reuse canonical IDs without writing shared labels', async context => {
  const current = { ...product, attributes: [attribute] };
  const draft = draftFromProduct(current);
  draft.attributes[0] = { ...draft.attributes[0], valueId: undefined, valueAr: '  سلكي  ', valueEn: ' WIRED ' };
  const directory = [{ ...attribute, valueId: secondValueId, value: { ar: 'سلكي', en: 'Wired' } }];
  context.mock.method(globalThis, 'fetch', async (url: string) => {
    assert.match(String(url), /admin\/attributes\?page=1&limit=50$/);
    return Response.json({ data: { items: directory, pagination: { page: 1, limit: 50, total: 1, totalPages: 1 } } });
  });
  const calls: unknown[] = [];
  await saveProductDraft(current, draft, async (method, payload) => { calls.push([method, payload]); return current; },
    undefined, undefined, async () => true);
  assert.deepEqual(calls, [['PATCH', { id, expectedUpdatedAt: updatedAt, attributeConfiguration: {
    items: [{ id: associationId, definitionId, valueId: secondValueId, sortOrder: 0 }], createMissing: false,
  } }]]);
});

test('ambiguous matches, ignored translations and incomplete directory reads preserve the full draft before mutation', async context => {
  const current = { ...product, attributes: [] };
  const draft = draftFromProduct(current);
  draft.attributes = [{ key:'new', nameAr:attribute.name.ar, valueAr:attribute.value.ar, nameEn:'Connectivity', valueEn:'Wireless' }];
  let items = [attribute];
  let total = 1;
  context.mock.method(globalThis, 'fetch', async () => Response.json({ data: { items, pagination: { page:1, limit:50, total, totalPages:1 } } }));
  for (const data of [
    [ { ...attribute, value: { ...attribute.value, en:'Wired' } } ],
    [ { ...attribute, name: { ...attribute.name, en:'Other' } } ],
    [attribute, { ...attribute, definitionId:secondDefinitionId, valueId:secondValueId }],
    [attribute, { ...attribute, valueId:secondValueId }],
    [],
  ]) {
    items = data; total = Math.max(1, items.length);
    let writes = 0;
    await assert.rejects(saveProductDraft(current, draft, async () => { writes++; return current; }, undefined, undefined, async () => true),
      (reason: unknown) => reason instanceof ProductSaveError && reason.draft === draft && /translation|could not be verified/.test(reason.message));
    assert.equal(writes, 0);
  }
});

test('an unapplied specification blocks product save in either mode without losing the in-progress row', async () => {
  for (const current of [undefined, product]) {
    const draft = current ? draftFromProduct(current) : emptyProductDraft();
    draft.pendingSpecification = { key:'pending', nameAr:'مسودة', valueAr:'', nameEn:'', valueEn:'' };
    let writes = 0;
    await assert.rejects(saveProductDraft(current, draft, async () => { writes++; return product; }),
      (reason: unknown) => reason instanceof ProductSaveError && reason.draft === draft && /Apply or cancel/.test(reason.message));
    assert.equal(writes, 0);
  }
});

test('translated entry checks later pages and leaves genuinely new names and values for atomic text creation', async context => {
  const { resolveTranslatedSpecifications } = await import('./product-specifications.ts');
  const pages: number[] = [];
  context.mock.method(globalThis, 'fetch', async (url: string) => {
    const page = Number(new URL(url).searchParams.get('page'));
    pages.push(page);
    const items = page === 2 ? [attribute] : Array.from({ length:50 }, (_, i) => ({
      ...secondAttribute, valueId: '550e8400-e29b-41d4-a716-' + String(i + 100).padStart(12, '0'),
      value: { ar:String(i), en:null },
    }));
    return Response.json({ data: { items, pagination:{ page, limit:50, total:51, totalPages:2 } } });
  });
  const matched = { nameAr:attribute.name.ar, valueAr:attribute.value.ar, valueEn:'Wireless', sortOrder:0 };
  const fresh = { nameAr:'طول السلك', valueAr:'متران', nameEn:'Cable length', valueEn:'2 m', sortOrder:1 };
  assert.deepEqual(await resolveTranslatedSpecifications([matched, fresh]), [{ definitionId, valueId, sortOrder:0 }, fresh]);
  assert.deepEqual(pages, [1, 2]);
});

test('a concurrent canonical creation must return the requested translations before the save is confirmed', async context => {
  context.mock.method(globalThis, 'fetch', async () => Response.json({ data:{ items:[], pagination:{ page:1, limit:50, total:0, totalPages:0 } } }));
  const current = { ...product, attributes:[] };
  const draft = draftFromProduct(current);
  draft.attributeCreateMissing = true;
  draft.attributes.push({ key:'new', nameAr:attribute.name.ar, nameEn:'Connectivity', valueAr:attribute.value.ar, valueEn:'Wireless' });
  let writes = 0;
  const different = { ...attribute, value:{ ar:attribute.value.ar, en:'Other' } };
  await assert.rejects(saveProductDraft(current, draft, async () => { writes++; return { ...product, attributes:[different] }; }, undefined, undefined, async () => true),
    (reason: unknown) => reason instanceof ProductSaveError && reason.draft === draft && (reason.reason as {code:string}).code === 'UNCONFIRMED_SAVE');
  assert.equal(writes, 1);
  const saved = { ...product, attributes:[attribute] };
  assert.equal(await saveProductDraft(current, draft, async () => saved, undefined, undefined, async () => true), saved);
});
