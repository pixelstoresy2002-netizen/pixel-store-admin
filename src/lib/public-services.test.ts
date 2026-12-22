import assert from 'node:assert/strict';
import test from 'node:test';
import { ApiError } from './api.ts';
import { fetchPublicService, fetchPublicServices, InvalidServicesResponse, normalizeServiceDetail, normalizeServiceList, publicServicesError, serviceText } from './public-services.ts';

const service = { id: 'one', slug: 'repair-service', name: { ar: 'صيانة', en: 'Repair' }, shortDescription: { ar: '', en: 'Short' }, description: { ar: 'تفاصيل', en: 'Details' }, highlights: null, workflowSteps: [], isFeatured: true, images: [] };
const images = Array.from({ length: 6 }, (_, index) => ({ url: `https://example.com/${index}`, alt: { ar: '', en: `Image ${index}` }, sortOrder: 10 - index }));

test('normalizes valid lists and empty lists without inventing optional content', () => {
  assert.deepEqual(normalizeServiceList({ services: [service] }), [service]);
  assert.deepEqual(normalizeServiceList({ services: [] }), []);
  assert.equal(serviceText(service.shortDescription, 'ar'), null);
  assert.equal(serviceText(service.name, 'en'), 'Repair');
  assert.equal(serviceText(service.name, 'ar'), 'صيانة');
});

test('detail hydration preserves API image order and limits display to five', () => {
  const item = normalizeServiceDetail({ item: { ...service, images } });
  assert.deepEqual(item.images, images.slice(0, 5));
  assert.equal(item.highlights, null);
  assert.deepEqual(item.workflowSteps, []);
  assert.deepEqual(normalizeServiceDetail({ item: service }).images, []);
});

test('missing required fields and malformed responses fail closed', () => {
  const missing: Partial<typeof service> = { ...service }; delete missing.highlights;
  for (const value of [null, {}, { services: null }, { services: [missing] }, { services: [{ ...service, images: null }] }, { services: [{ ...service, images: [{ url: '', alt: { ar: '', en: '' }, sortOrder: '1' }] }] }]) assert.throws(() => normalizeServiceList(value), InvalidServicesResponse);
  assert.throws(() => normalizeServiceDetail({}), InvalidServicesResponse);
});

test('fetch uses the documented GET paths and a failed request can be retried', async (context) => {
  let calls = 0;
  const fetchMock = context.mock.method(globalThis, 'fetch', async () => {
    calls++;
    if (calls === 1) return new Response(JSON.stringify({ requestId: 'req-1', error: { code: 'PUBLIC_CONTENT_UNAVAILABLE', message: 'Unavailable' } }), { status: 503, headers: { 'content-type': 'application/json' } });
    return new Response(JSON.stringify({ data: calls === 2 ? { services: [service] } : { item: { ...service, images } } }), { status: 200, headers: { 'content-type': 'application/json' } });
  });
  await assert.rejects(fetchPublicServices(), (error: unknown) => error instanceof ApiError && publicServicesError(error, 'ar').includes('req-1'));
  assert.deepEqual(await fetchPublicServices(), [service]);
  assert.equal((await fetchPublicService('repair-service')).images.length, 5);
  assert.match(String(fetchMock.mock.calls[1].arguments[0]), /\/api\/content\?section=services$/);
  assert.match(String(fetchMock.mock.calls[2].arguments[0]), /\/api\/services\/repair-service$/);
  assert.equal(fetchMock.mock.calls[2].arguments[1]?.credentials, 'include');
  await assert.rejects(fetchPublicService('../bad'), InvalidServicesResponse);
  assert.match(publicServicesError(new ApiError('missing', 404), 'en'), /unavailable/);
  assert.equal(calls, 3);
});
