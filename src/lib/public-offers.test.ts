import assert from 'node:assert/strict';
import test from 'node:test';
import { ApiError } from './api.ts';
import { fetchPublicOffers, formatPublicOfferUsd, InvalidOffersResponse, normalizePublicOffers, publicOffersError } from './public-offers.ts';

const offer = { id: 'offer', title: { ar: 'عرض', en: 'Offer' }, description: { ar: 'وصف', en: 'Description' },
  priceUsdCents: 9999, basePriceUsdCents: 12000, savingsUsdCents: 2001,
  startsAt: '2026-01-01T00:00:00Z', endsAt: '2026-01-31T00:00:00Z',
  product: { id: 'product', slug: 'product', sku: 'SKU', name: { ar: 'منتج', en: 'Product' } } };

test('normalization keeps returned offers and distinguishes empty from missing or invalid data', () => {
  assert.deepEqual(normalizePublicOffers({ offers: [offer] }), [offer]);
  assert.deepEqual(normalizePublicOffers({ offers: [] }), []);
  for (const value of [null, {}, { offers: null }, { offers: [{ ...offer, product: null }] }, { offers: [{ ...offer, endsAt: 'invalid' }] }, { offers: [{ ...offer, priceUsdCents: 1.5 }] }]) {
    assert.throws(() => normalizePublicOffers(value), InvalidOffersResponse);
  }
});

test('currency formatting preserves integer cents without rounding at large values', () => {
  assert.equal(formatPublicOfferUsd(0, 'en'), '$0.00');
  assert.equal(formatPublicOfferUsd(9999, 'en'), '$99.99');
  assert.equal(formatPublicOfferUsd(9007199254740991, 'en'), '$90,071,992,547,409.91');
  assert.equal(formatPublicOfferUsd(-1, 'en'), '-$0.01');
  assert.equal(formatPublicOfferUsd(1234, 'ar'), new Intl.NumberFormat('ar', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(12.34));
  assert.throws(() => formatPublicOfferUsd(Number.NaN, 'en'), InvalidOffersResponse);
});

test('the public feed uses the central credentialed GET and propagates API errors', async (context) => {
  const fetchMock = context.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({ data: { offers: [] } }), { status: 200, headers: { 'content-type': 'application/json' } }));
  assert.deepEqual(await fetchPublicOffers(), []);
  assert.match(String(fetchMock.mock.calls[0].arguments[0]), /\/api\/content\?section=offers$/);
  assert.equal(fetchMock.mock.calls[0].arguments[1]?.credentials, 'include');
  fetchMock.mock.mockImplementation(async () => new Response(JSON.stringify({ requestId: 'req-123', error: { code: 'PUBLIC_CONTENT_UNAVAILABLE', message: 'Unavailable' } }), { status: 503, headers: { 'content-type': 'application/json' } }));
  await assert.rejects(fetchPublicOffers(), (error: unknown) => error instanceof ApiError && error.status === 503 && error.requestId === 'req-123');
});

test('error messages distinguish malformed responses and retain request IDs', () => {
  assert.match(publicOffersError(new InvalidOffersResponse(), 'en'), /incomplete or invalid/);
  assert.match(publicOffersError(new ApiError('Unavailable', 503, 'req-123'), 'ar'), /req-123/);
  assert.match(publicOffersError(new Error('Network'), 'en'), /Could not load/);
});
