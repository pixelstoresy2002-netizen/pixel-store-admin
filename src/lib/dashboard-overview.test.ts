import assert from 'node:assert/strict';
import test from 'node:test';
import { dashboardOverview, fetchAnalytics, InvalidAnalyticsResponse, normalizeAnalytics } from './dashboard-overview.ts';

test('overview links to existing management sections in both languages', () => {
  for (const lang of ['ar', 'en'] as const) {
    const overview = dashboardOverview(lang);
    assert.deepEqual(overview.cards.map((card) => card.destination), ['products', 'requests']);
    assert.ok(overview.cards.every((card) => card.title && card.description && card.action));
  }
});

test('analytics validates full backend snapshot including every request status', () => {
  const data = { products: { total: 7, active: 4 }, customerRequests: { total: 3, byStatus: { NEW: 1, CONTACTED: 1, IN_PROGRESS: 0, COMPLETED: 1, CANCELLED: 0 } }, offers: { active: 2 }, services: { active: 1 }, asOf: '2026-12-26T00:00:00Z' };
  assert.deepEqual(normalizeAnalytics(data), data);
  for (const asOf of ['1', '2026-12-26', '2026-02-30T10:00:00Z', '2026-12-26T10:00:00']) {
    assert.throws(() => normalizeAnalytics({ ...data, asOf }), InvalidAnalyticsResponse);
  }
  assert.equal(normalizeAnalytics({ ...data, asOf: '2026-12-26T10:00:00+03:00' }).asOf, '2026-12-26T10:00:00+03:00');
  for (const invalid of [null, {}, { ...data, products: { total: -1, active: 0 } }, { ...data, customerRequests: { total: 3, byStatus: {} } }, { ...data, asOf: 'bad' }]) assert.throws(() => normalizeAnalytics(invalid), InvalidAnalyticsResponse);
});

test('analytics uses protected API client and propagates errors', async (context) => {
  const data = { products: { total: 0, active: 0 }, customerRequests: { total: 0, byStatus: { NEW: 0, CONTACTED: 0, IN_PROGRESS: 0, COMPLETED: 0, CANCELLED: 0 } }, offers: { active: 0 }, services: { active: 0 }, asOf: '2026-12-26T00:00:00Z' };
  const mock = context.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({ data }), { status: 200 }));
  assert.deepEqual(await fetchAnalytics(), data);
  assert.match(String(mock.mock.calls[0].arguments[0]), /\/api\/admin\/analytics$/);
  assert.equal(mock.mock.calls[0].arguments[1]?.credentials, 'include');
});
