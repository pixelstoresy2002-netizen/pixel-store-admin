import assert from 'node:assert/strict';
import test from 'node:test';
import { ApiError } from './api.ts';
import { fetchPublicSettings, InvalidSettingsResponse, normalizePublicSettings } from './public-settings.ts';

const settings = { storeName: { ar: 'متجر', en: 'Store' }, storeDescription: { ar: 'وصف', en: 'Description' }, usdToSypRate: 0, contact: { phone: null, whatsapp: '123', email: null, address: { ar: 'عنوان', en: 'Address' }, facebook: null, instagram: null } };

test('valid settings preserve bilingual content, nullable contacts and zero rate', () => {
  assert.deepEqual(normalizePublicSettings({ settings }), settings);
  assert.equal(normalizePublicSettings({ settings: null }), null);
});

test('missing or malformed settings and required nested fields are rejected', () => {
  for (const data of [null, [], {}, { settings: undefined }, { settings: [] }, { settings: {} },
    { settings: { ...settings, storeName: { ar: 'متجر' } } },
    { settings: { ...settings, usdToSypRate: '1' } },
    { settings: { ...settings, contact: null } },
    { settings: { ...settings, contact: { ...settings.contact, phone: undefined } } },
    { settings: { ...settings, contact: { ...settings.contact, address: null } } }]) {
    assert.throws(() => normalizePublicSettings(data), InvalidSettingsResponse);
  }
});

test('failed and incomplete settings requests can be retried with a credentialed GET', async (context) => {
  let calls = 0;
  const fetchMock = context.mock.method(globalThis, 'fetch', async () => {
    calls++;
    if (calls === 1) return new Response(JSON.stringify({ requestId: 'req-1', error: { code: 'PUBLIC_CONTENT_UNAVAILABLE', message: 'Unavailable' } }), { status: 503 });
    if (calls === 2) return new Response(JSON.stringify({ data: { settings: {} } }), { status: 200 });
    return new Response(JSON.stringify({ data: { settings } }), { status: 200 });
  });
  await assert.rejects(fetchPublicSettings(), (error: unknown) => error instanceof ApiError && error.status === 503 && error.code === 'PUBLIC_CONTENT_UNAVAILABLE');
  await assert.rejects(fetchPublicSettings(), InvalidSettingsResponse);
  assert.deepEqual(await fetchPublicSettings(), settings);
  assert.equal(calls, 3);
  assert.match(String(fetchMock.mock.calls[2].arguments[0]), /\/api\/content\?section=settings$/);
  assert.equal(fetchMock.mock.calls[2].arguments[1]?.credentials, 'include');
});
