import assert from 'node:assert/strict';
import test from 'node:test';
import { supportsAtomicVariantCreate, verifyAtomicVariantCreate } from './variant-create-contract.ts';

const spec = {
  paths: { '/api/admin/products': { post: { description: 'An initial variant configuration is created atomically with an inactive product.', requestBody: { content: { 'application/json': { schema: { $ref: '#/components/schemas/AdminProductCreateInput' } } } } } } },
  components: { schemas: {
    AdminProductCreateInput: { properties: { variantConfiguration: { $ref: '#/components/schemas/AdminProductInitialVariantConfiguration' } } },
    AdminProductInitialVariantConfiguration: { additionalProperties: false, required: ['enabled', 'axisName', 'variants'], properties: {
      enabled: { const: true }, axisName: { type: 'string' }, variants: { type: 'array', minItems: 1, maxItems: 100, items: { additionalProperties: false, required: ['value', 'priceUsdCents', 'stockStatus', 'sortOrder', 'isActive'], properties: {
        value: { type: 'string' }, priceUsdCents: { type: 'integer' }, stockStatus: { enum: ['IN_STOCK', 'OUT_OF_STOCK', 'ON_REQUEST'] }, sortOrder: { type: 'integer' }, isActive: { type: 'boolean' },
      } } },
    } },
  } },
};

test('only a published atomic hidden-create contract enables the operation', () => {
  assert.equal(supportsAtomicVariantCreate(spec), true);
  for (const invalid of [null, {}, { ...spec, paths: {} }, { ...spec, components: {} }]) assert.equal(supportsAtomicVariantCreate(invalid), false);
  const correctedDocs = structuredClone(spec);
  correctedDocs.paths['/api/admin/products'].post.description = 'Create a hidden variant family.';
  assert.equal(supportsAtomicVariantCreate(correctedDocs), true);
  const unsafe = structuredClone(spec);
  unsafe.components.schemas.AdminProductInitialVariantConfiguration.properties.variants.items.additionalProperties = true;
  assert.equal(supportsAtomicVariantCreate(unsafe), false);
});

test('the configured API specification is read without credentials and failures fail closed', async (context) => {
  let state = 'valid';
  const mock = context.mock.method(globalThis, 'fetch', async () => {
    if (state === 'network') throw new Error('offline');
    return new Response(state === 'invalid' ? '{' : JSON.stringify(spec), { status: state === 'status' ? 404 : 200 });
  });
  assert.equal(await verifyAtomicVariantCreate(), true);
  assert.match(String(mock.mock.calls[0].arguments[0]), /\/openapi\.json$/);
  assert.equal(mock.mock.calls[0].arguments[1]?.credentials, 'omit');
  assert.equal(mock.mock.calls[0].arguments[1]?.redirect, 'error');
  for (state of ['invalid', 'status', 'network']) assert.equal(await verifyAtomicVariantCreate(), false);
});
