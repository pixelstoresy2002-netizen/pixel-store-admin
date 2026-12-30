import assert from 'node:assert/strict';
import test from 'node:test';

import { ApiError, apiRequest } from './api.ts';
import { buildRequestUpdatePayload, formatHistoricalSyp, formatHistoricalUsd, hasRequestFilters, matchesSavedRequest, normalizeRequestList, requestDraftPayload, requestHistoryView, requestListQuery, requestStatuses } from './request-history.ts';
import type { AdminCustomerRequest } from '../types/api.ts';

const request: AdminCustomerRequest = {
  id: '550e8400-e29b-41d4-a716-446655440010',
  customerName: 'Ada', customerPhone: '+963900000000', note: 'Details please', adminNotes: null,
  productId: '550e8400-e29b-41d4-a716-446655440000',
  productName: { ar: 'منتج قديم', en: 'Old product' }, productSku: 'PXL-OLD',
  variant: { id: '550e8400-e29b-41d4-a716-446655440001', axisName: 'Capacity', value: '128 GB' },
  usdPriceCentsSnapshot: 120_000, usdRateSnapshot: 12_000, sypPriceSnapshot: '14400000',
  status: 'NEW', createdAt: '2026-12-01T10:00:00.000Z', updatedAt: '2026-12-01T11:00:00.000Z',
};

test('selected variant and prices come from the historical Admin request DTO', () => {
  assert.deepEqual(requestHistoryView(request, 'en'), {
    productName: 'Old product',
    variant: { id: request.variant?.id, axisName: 'Capacity', value: '128 GB' },
    usdPrice: '$1,200.00', sypPrice: '14,400,000', exchangeRate: '12,000',
  });
  assert.equal(requestHistoryView(request, 'ar').productName, 'منتج قديم');
});

test('request lists validate nested historical fields, nullable deleted relations and pagination before rendering', () => {
  const pagination = { page: 1, limit: 20, total: 1, totalPages: 1 };
  for (const status of requestStatuses) {
    const item = { ...request, productId: null, status, sypPriceSnapshot: '900719925474099312345' };
    assert.deepEqual(normalizeRequestList({ items: [item], pagination }).items, [item]);
  }
  for (const item of [{ ...request, productName: { ar: {} } }, { ...request, variant: { id: 'v' } },
    { ...request, adminNotes: undefined }, { ...request, status: 'ARCHIVED' }, { ...request, sypPriceSnapshot: 123 },
    { ...request, updatedAt: '2026-02-30T00:00:00Z' }]) {
    assert.throws(() => normalizeRequestList({ items: [item], pagination }));
  }
  assert.throws(() => normalizeRequestList({ items: null, pagination }));
  assert.throws(() => normalizeRequestList({ items: [], pagination: { ...pagination, total: -1 } }));
  assert.deepEqual(normalizeRequestList({ items: [], pagination: { ...pagination, total: 0, totalPages: 0 } }).items, []);
});

test('request PATCH success requires the full saved DTO for the submitted ID', () => {
  assert.equal(matchesSavedRequest({ item: request }, request.id), true);
  for (const data of [null, {}, { item: { ...request, variant: [] } }, { item: { ...request, id: 'different' } }]) {
    assert.equal(matchesSavedRequest(data, request.id), false);
  }
});

test('historical simple-product request keeps variant null', () => {
  const simple = { ...request, variant: null, usdPriceCentsSnapshot: 75_000, sypPriceSnapshot: '9000000' };
  assert.deepEqual(requestHistoryView(simple, 'en'), {
    productName: 'Old product', variant: null, usdPrice: '$750.00', sypPrice: '9,000,000', exchangeRate: '12,000',
  });
});

test('missing snapshot fields are omitted instead of invented', () => {
  assert.deepEqual(requestHistoryView({ variant: null }, 'en'), {
    productName: null, variant: null, usdPrice: null, sypPrice: null, exchangeRate: null,
  });
  assert.deepEqual(requestHistoryView({ productName: { ar: 'الاسم', en: '' }, usdPriceCentsSnapshot: 0 }, 'en'), {
    productName: 'الاسم', variant: null, usdPrice: '$0.00', sypPrice: null, exchangeRate: null,
  });
});

test('large SYP snapshots and USD cents format without floating-point conversion', () => {
  assert.equal(formatHistoricalSyp('900719925474099312345', 'en'), '900,719,925,474,099,312,345');
  assert.equal(formatHistoricalUsd(100_000_000, 'en'), '$1,000,000.00');
  assert.equal(formatHistoricalUsd(2_147_483_647, 'en'), '$21,474,836.47');
  assert.equal(formatHistoricalSyp(undefined, 'en'), null);
});

test('status and internal-note updates retain the versioned editable-only payload', () => {
  assert.deepEqual(buildRequestUpdatePayload(request, { status: 'CONTACTED' }), {
    id: request.id, expectedUpdatedAt: request.updatedAt, status: 'CONTACTED',
  });
  assert.deepEqual(buildRequestUpdatePayload(request, { adminNotes: 'Follow up tomorrow' }), {
    id: request.id, expectedUpdatedAt: request.updatedAt, adminNotes: 'Follow up tomorrow',
  });
});

test('request filters send only documented parameters', () => {
  assert.deepEqual(Object.fromEntries(new URLSearchParams(requestListQuery(2, '  Ada  ', 'NEW'))), { page: '2', limit: '7', q: 'Ada', status: 'NEW' });
  assert.deepEqual(Object.fromEntries(new URLSearchParams(requestListQuery(1, ' ', ''))), { page: '1', limit: '7' });
  assert.equal(hasRequestFilters('', ''), false);
  assert.equal(hasRequestFilters('  ', ''), false);
  assert.equal(hasRequestFilters('', 'NEW'), true);
  assert.equal(hasRequestFilters('Ada', ''), true);
});

test('one versioned update combines changes and leaves historical snapshots out', () => {
  assert.equal(requestDraftPayload(request, request.status, ''), null);
  assert.deepEqual(requestDraftPayload(request, 'CONTACTED', 'Call tomorrow'), { id: request.id, expectedUpdatedAt: request.updatedAt, status: 'CONTACTED', adminNotes: 'Call tomorrow' });
  assert.deepEqual(requestDraftPayload({ ...request, adminNotes: 'Old' }, request.status, ''), { id: request.id, expectedUpdatedAt: request.updatedAt, adminNotes: null });
  assert.throws(() => requestDraftPayload(request, request.status, 'x'.repeat(2001)), /NOTES_TOO_LONG/);
});

test('central API client preserves protected request errors and request IDs', async (context) => {
  context.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({
    requestId: 'conflict-request-id', error: { code: 'REQUEST_CONFLICT', message: 'Customer request changed. Refresh and try again.' },
  }), { status: 409, headers: { 'content-type': 'application/json' } }));
  await assert.rejects(apiRequest('/api/admin/customer-requests', { method: 'PATCH' }), (error: unknown) => {
    assert.ok(error instanceof ApiError);
    assert.equal(error.status, 409);
    assert.equal(error.code, 'REQUEST_CONFLICT');
    assert.equal(error.requestId, 'conflict-request-id');
    return true;
  });
});
