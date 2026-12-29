import assert from 'node:assert/strict';
import test from 'node:test';
import { findRecord, listDestination, safeDestination, sectionActive } from './admin-routing.ts';

test('return targets allow only supported dashboard routes and scope editor returns to the original collection', () => {
  const id = '550e8400-e29b-41d4-a716-446655440010';
  for (const value of [
    '/products/new',
    '/settings/edit',
    '/taxonomy/brands/' + id + '/edit?from=%2Ftaxonomy%2Fbrands',
  ])
    assert.equal(safeDestination(value), value);
  for (const value of [
    'https://example.org',
    '//example.org',
    '/\\example.org',
    '/login',
    '/requests/new',
    '/media/delete',
    '/products/../login',
    '/products%2Fnew',
  ])
    assert.equal(safeDestination(value), '/');
  assert.equal(listDestination('/products', '/products?page=3'), '/products?page=3');
  assert.equal(listDestination('/products', '/settings'), '/products');
  assert.equal(sectionActive('/taxonomy/brands/new', '/taxonomy'), true);
  assert.equal(sectionActive('/products/new', '/'), false);
  assert.equal(sectionActive('/services-other', '/services'), false);
});

test('linked products return only to supported tag contexts or their product list', () => {
  const tag = '/taxonomy/use-case-tags/550e8400-e29b-41d4-a716-446655440010/edit?from=%2Ftaxonomy%2Fuse-case-tags%3Fpage%3D2';
  for (const path of [tag, '/taxonomy/use-case-tags?page=2']) assert.equal(listDestination('/products', path), path);
  for (const path of ['/taxonomy/use-case-tags/new', '/taxonomy/use-case-tags/no/edit','//external.example/']) {
    assert.equal(listDestination('/products', path),'/products');
  }
  assert.equal(listDestination('/offers',tag),'/offers');
});
test('paginated lookup stops on exhaustion, invalid IDs, mismatched page responses and abort', async () => {
  const id = '550e8400-e29b-41d4-a716-446655440010',
    controller = new AbortController();
  const reads: number[] = [];
  const load = async (page: number) => {
    reads.push(page);
    return { items: [], pagination: { page, totalPages: 2 } };
  };
  assert.equal(await findRecord('invalid', load, controller.signal), null);
  assert.deepEqual(reads, []);
  assert.equal(await findRecord(id, load, controller.signal), null);
  assert.deepEqual(reads, [1, 2]);
  await assert.rejects(
    findRecord(id, async () => ({ items: [], pagination: { page: 3, totalPages: 3 } }), controller.signal),
    /Invalid paginated response/,
  );
  controller.abort();
  await assert.rejects(findRecord(id, load, controller.signal), { name: 'AbortError' });
  assert.deepEqual(reads, [1, 2]);
});
