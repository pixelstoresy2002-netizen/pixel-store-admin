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

test('attribute PATCH sends the complete ordered association list and keeps existing IDs', () => {
  const draft = draftFromProduct(product);
  draft.attributes = [
    { ...draft.attributes[1] },
    { ...draft.attributes[0], valueAr: 'سلكي', valueEn: 'Wired' },
    { key: 'new', nameAr: 'الذاكرة', nameEn: 'Memory', valueAr: '16 غيغابايت', valueEn: '16 GB' },
  ];
  assert.deepEqual(buildPatchPayload(product, draft), { id, expectedUpdatedAt: updatedAt,
    attributeConfiguration: { items: [
      { id: secondAssociationId, nameAr: 'الواجهة', valueAr: 'USB 3.2', sortOrder: 0 },
      { id: associationId, nameAr: 'الاتصال', nameEn: 'Connectivity', valueAr: 'سلكي', valueEn: 'Wired', sortOrder: 1 },
      { nameAr: 'الذاكرة', nameEn: 'Memory', valueAr: '16 غيغابايت', valueEn: '16 GB', sortOrder: 2 },
    ] } });
});

test('removing an association omits its ID and never sends definition/value CRUD fields', () => {
  const draft = draftFromProduct(product);
  draft.attributes = [draft.attributes[1]];
  assert.deepEqual(buildAttributeConfiguration(product, draft), {
    items: [{ id: secondAssociationId, nameAr: 'الواجهة', valueAr: 'USB 3.2', sortOrder: 0 }],
  });
  assert.deepEqual(buildPatchPayload(product, { ...draft, attributes: [] }), {
    id, expectedUpdatedAt: updatedAt, attributeConfiguration: { items: [] },
  });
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
  assert.throws(() => buildAttributeConfiguration(product, draft), /shared value/);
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
  assert.throws(() => buildPatchPayload(legacy, draft), /did not return structured attributes/);
  const malformed = { ...product, attributes: [{ ...attribute, definitionId: 'bad-id' }] };
  assert.equal(attributeSourceStatus(malformed), 'malformed');
  assert.deepEqual(buildPatchPayload(malformed, { ...draftFromProduct(malformed), nameAr: 'منتج جديد' }), { id, expectedUpdatedAt: updatedAt, nameAr: 'منتج جديد' });
  assert.throws(() => buildAttributeConfiguration(malformed, draft), /incomplete attribute IDs/);
});

test('attribute-only updates preserve variants, pricing, visibility, and expectedUpdatedAt', async () => {
  const variant = { id: '550e8400-e29b-41d4-a716-446655440030', value: '64 GB', priceUsdCents: 800,
    stockStatus: 'IN_STOCK' as const, imageId: null, imageUrl: null, sortOrder: 0, isActive: true };
  const configured: AdminProduct = { ...product, variants: { enabled: true, axisName: 'Capacity', representative: null, items: [variant] } };
  const draft = draftFromProduct(configured);
  draft.attributes[0].valueAr = 'سلكي'; draft.attributes[0].valueEn = 'Wired';
  const payload = buildPatchPayload(configured, draft);
  assert.equal(payload?.expectedUpdatedAt, updatedAt);
  assert.equal(payload?.variantConfiguration, undefined);
  assert.equal(payload?.isActive, undefined);
  assert.equal(payload?.stockStatus, undefined);
  const calls: Array<{ method: string; payload: unknown }> = [];
  await saveProductDraft(configured, draft, async (method, body) => { calls.push({ method, payload: body }); return configured; });
  assert.deepEqual(calls, [{ method: 'PATCH', payload }]);
  assert.deepEqual(configured.variants?.items, [variant]);
});

test('new-product attributes are blocked before POST; API validation and conflicts remain actionable', async () => {
  const draft = { ...emptyProductDraft(), attributes: [{ key: 'new', nameAr: 'الذاكرة', nameEn: '', valueAr: '16', valueEn: '' }] };
  let mutations = 0;
  await assert.rejects(saveProductDraft(undefined, draft, async () => { mutations++; return product; }), ProductSaveError);
  assert.equal(mutations, 0);
  assert.match(productErrorMessage(Object.assign(new Error('Invalid attribute'), { code: 'INVALID_ATTRIBUTE', status: 400 })), /Refresh the product/);
  assert.match(productErrorMessage(Object.assign(new Error('Conflict'), { code: 'PRODUCT_CONFLICT', status: 409 })), /Refresh before retrying/);
});

test('an attribute API failure keeps the unsaved rows and returned request ID', async () => {
  const draft = draftFromProduct(product);
  draft.attributes[0].valueAr = 'سلكي';
  draft.attributes[0].valueEn = 'Wired';
  let mutations = 0;
  let failure: ProductSaveError | undefined;
  try { await saveProductDraft(product, draft, async () => {
    mutations++;
    throw Object.assign(new Error('Attribute association identifiers are invalid.'), { code: 'INVALID_ATTRIBUTE', status: 400, requestId: 'attribute-request-id' });
  }); } catch (error) { if (error instanceof ProductSaveError) failure = error; else throw error; }
  assert.equal(mutations, 1);
  assert.deepEqual(failure?.draft, draft);
  assert.equal(failure?.product, product);
  assert.match(failure?.message ?? '', /Request ID: attribute-request-id/);
});
