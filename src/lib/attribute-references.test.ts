import assert from 'node:assert/strict';
import test from 'node:test';
import { ApiError } from './api.ts';
import { fetchAttributeReferences, InvalidAttributeReferences, normalizeAttributeReferences } from './attribute-references.ts';

const item = { definitionId: 'definition-id', valueId: 'value-id', name: { ar: 'الاتصال', en: null }, value: { ar: 'لاسلكي', en: 'Wireless' } };
const data = { items: [item], pagination: { page: 2, limit: 50, total: 51, totalPages: 2 } };

test('canonical pairs preserve IDs and nullable translations', () => {
  assert.deepEqual(normalizeAttributeReferences(data), data);
  assert.deepEqual(normalizeAttributeReferences({ items: [], pagination: { page: 1, limit: 50, total: 0, totalPages: 0 } }).items, []);
});

test('incomplete references and invalid pagination are rejected', () => {
  for (const value of [null, {}, { ...data, items: null }, { ...data, items: [{ ...item, valueId: undefined }] },
    { ...data, items: [{ ...item, name: { ar: 'الاسم' } }] }, { ...data, pagination: { ...data.pagination, limit: 51 } },
    { ...data, pagination: { ...data.pagination, page: 0 } }]) assert.throws(() => normalizeAttributeReferences(value), InvalidAttributeReferences);
});

test('protected paginated read preserves errors and supports a retry', async (context) => {
  let calls = 0;
  const mock = context.mock.method(globalThis, 'fetch', async () => {
    calls++;
    return calls === 1 ? new Response(JSON.stringify({ requestId: 'req', error: { code: 'ADMIN_ACCESS_DENIED', message: 'Denied' } }), { status: 403 }) : new Response(JSON.stringify({ data }), { status: 200 });
  });
  await assert.rejects(fetchAttributeReferences(2), (error: unknown) => error instanceof ApiError && error.status === 403 && error.requestId === 'req');
  assert.deepEqual(await fetchAttributeReferences(2), data);
  assert.match(String(mock.mock.calls[1].arguments[0]), /\/api\/admin\/attributes\?page=2&limit=5$/);
  assert.equal(mock.mock.calls[1].arguments[1]?.credentials, 'include');
  await assert.rejects(fetchAttributeReferences(0), InvalidAttributeReferences);
  assert.equal(calls, 2);
});

test('specification searches find later pages by translated name or value and reuse cached pages', async context => {
  const { specificationPage } = await import('./product-specifications.ts');
  const calls: string[] = [];
  context.mock.method(globalThis, 'fetch', async (url: string) => {
    calls.push(url);
    const page = Number(new URL(url).searchParams.get('page'));
    return Response.json({ data: { pagination: { page, limit: 1, total: 2, totalPages: 2 }, items: [
      page === 1 ? item : { ...item, valueId: 'second', value: { ar: 'سلكي', en: 'Wired' } },
    ] } });
  });
  const cache = new Map();
  const signal = new AbortController().signal;
  const found = await specificationPage(1, 'WIRED', signal, cache);
  assert.deepEqual(found.items.map(entry => entry.valueId), ['second']);
  assert.equal(found.pagination.totalPages, 1);
  assert.deepEqual((await specificationPage(2, 'اتصال', signal, cache)).items, found.items);
  assert.equal(calls.length, 2);
});

test('specification search reads only enough directory pages for a result page and its next control', async context => {
  const { specificationPage } = await import('./product-specifications.ts');
  const pages: number[] = [];
  context.mock.method(globalThis, 'fetch', async (url: string) => {
    const params = new URL(url).searchParams;
    const page = Number(params.get('page'));
    assert.equal(params.get('limit'), '5');
    pages.push(page);
    return Response.json({ data: { pagination: { page, limit: 5, total: 50, totalPages: 10 },
      items: Array.from({ length: 5 }, (_, index) => ({ ...item, valueId: page + '-' + index })) } });
  });
  const signal = new AbortController().signal;
  const cache = new Map();
  const first = await specificationPage(1, 'wireless', signal, cache);
  assert.equal(first.items.length, 5);
  assert.equal(first.totalKnown, false);
  assert.deepEqual(pages, [1, 2]);
  const second = await specificationPage(2, 'wireless', signal, cache);
  assert.equal(second.items[0].valueId, '2-0');
  assert.deepEqual(pages, [1, 2, 3]);
});
