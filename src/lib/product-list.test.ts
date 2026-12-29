import assert from 'node:assert/strict';
import test from 'node:test';
import { hasProductFilters, initialProductFilters, productListQuery, readProductFilters } from './product-list.ts';

test('direct list URLs normalize unsupported filters without converting invalid visibility to hidden', () => {
  const params = new URLSearchParams('condition=other&active=other&sort=other&order=other');
  assert.deepEqual(readProductFilters(params), initialProductFilters);
  assert.equal(readProductFilters(new URLSearchParams('active=false&order=asc')).active, 'false');
});

test('product query includes only supported filters and preserves false visibility', () => {
  const query = new URLSearchParams(productListQuery({ ...initialProductFilters, search: '  Pixel  ', categoryId: 'category', brandId: 'brand', condition: 'USED', active: 'false', sort: 'priceUsd', order: 'asc' }, 2));
  assert.deepEqual(Object.fromEntries(query), { includeReferences: 'true', page: '2', limit: '20', q: 'Pixel', categoryId: 'category', brandId: 'brand', condition: 'USED', active: 'false', sort: 'priceUsd', order: 'asc' });
  const defaults = new URLSearchParams(productListQuery(initialProductFilters, 1));
  assert.equal(defaults.has('active'), false);
  assert.equal(defaults.has('q'), false);
});

test('reset availability accounts for search, filters and sort order', () => {
  assert.equal(hasProductFilters(initialProductFilters), false);
  assert.equal(hasProductFilters({ ...initialProductFilters, active: 'false' }), true);
  assert.equal(hasProductFilters({ ...initialProductFilters, search: 'pixel' }), true);
  assert.equal(hasProductFilters({ ...initialProductFilters, order: 'asc' }), true);
});
