import assert from 'node:assert/strict';
import test from 'node:test';
import { ApiError } from './api.ts';
import { bannerText, fetchPublicBanners, InvalidBannersResponse, normalizePublicBanners, publicBannersError, safeBannerUrl } from './public-banners.ts';

const first = { id: 'first', kind: 'HERO', title: { ar: 'رئيسي', en: 'Hero' }, subtitle: { ar: '', en: 'Subtitle' }, imageUrl: 'https://example.com/banner.png', destinationUrl: null, destinationLabel: { ar: '', en: '' } };
const second = { ...first, id: 'second', kind: 'PROMO', imageUrl: '', destinationUrl: 'https://example.com/offers' };
const payload = (banners: unknown[]) => ({ homepage: { banners, featuredProducts: [] } });

test('normalizes public banners without changing API order or filling missing text', () => {
  const banners = normalizePublicBanners(payload([second, first]));
  assert.deepEqual(banners, [second, first]);
  assert.equal(bannerText(banners[1].title, 'ar'), 'رئيسي');
  assert.equal(bannerText(banners[1].title, 'en'), 'Hero');
  assert.equal(bannerText(banners[1].subtitle, 'ar'), null);
  assert.equal(banners[1].destinationUrl, null);
  assert.equal(banners[0].imageUrl, '');
  assert.deepEqual(normalizePublicBanners(payload([])), []);
});

test('rejects missing required fields, invalid kinds and malformed responses', () => {
  const withoutImage: Partial<typeof first> = { ...first }; delete withoutImage.imageUrl;
  for (const data of [null, {}, { homepage: {} }, { homepage: { banners: [] } }, payload([{ ...first, kind: 'OTHER' }]), payload([withoutImage]), payload([{ ...first, destinationUrl: undefined }]), payload([{ ...first, title: { ar: 'اسم' } }])]) {
    assert.throws(() => normalizePublicBanners(data), InvalidBannersResponse);
  }
});

test('safe URLs permit only absolute HTTPS without credentials', () => {
  assert.equal(safeBannerUrl('https://example.com/path'), 'https://example.com/path');
  for (const value of [null, '', '/relative', '//example.com', 'http://example.com', 'javascript:alert(1)', 'https://user:password@example.com/', ' https://example.com']) assert.equal(safeBannerUrl(value), null);
});

test('fetches homepage through the central client and reports errors', async (context) => {
  const fetchMock = context.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({ data: payload([]) }), { status: 200, headers: { 'content-type': 'application/json' } }));
  assert.deepEqual(await fetchPublicBanners(), []);
  assert.match(String(fetchMock.mock.calls[0].arguments[0]), /\/api\/content\?section=homepage$/);
  assert.equal(fetchMock.mock.calls[0].arguments[1]?.credentials, 'include');
  fetchMock.mock.mockImplementation(async () => new Response(JSON.stringify({ requestId: 'request-123', error: { code: 'PUBLIC_CONTENT_UNAVAILABLE', message: 'Unavailable' } }), { status: 503, headers: { 'content-type': 'application/json' } }));
  await assert.rejects(fetchPublicBanners(), (error: unknown) => error instanceof ApiError && error.status === 503 && publicBannersError(error, 'ar').includes('request-123'));
  assert.match(publicBannersError(new InvalidBannersResponse(), 'en'), /incomplete or invalid/);
});
