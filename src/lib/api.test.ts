import assert from 'node:assert/strict';
import test from 'node:test';

import { ApiError, apiRequest, invalidatesSession, queryString } from './api.ts';

test('API query construction omits empty values and preserves supported filters', () => {
  assert.equal(queryString({ page: 2, q: 'ROG', active: true, ignored: '', none: undefined }), 'page=2&q=ROG&active=true');
});

test('only an unauthenticated status triggers session invalidation', () => {
  assert.equal(invalidatesSession(401), true);
  for (const status of [200, 400, 403, 404, 409, 500, 503]) assert.equal(invalidatesSession(status), false);
});

test('invalid JSON and invalid envelope shapes fail safely without exposing response content', async (context) => {
  let content = '';
  context.mock.method(globalThis, 'fetch', async () => new Response(content, { status: 200, headers: { 'x-request-id': 'header-id' } }));
  for (const value of ['null', '[]', '42', '"private"', 'true', '{', '{"requestId":42,"data":{}}', '{"data":{},"error":[]}']) {
    content = value;
    await assert.rejects(apiRequest('/test'), (error: unknown) => error instanceof ApiError && error.status === 200 && error.requestId === 'header-id' && error.message === 'The API returned an invalid response.');
  }
  content = '{}';
  await assert.rejects(apiRequest('/test'), (error: unknown) => error instanceof ApiError && error.status === 200);
});

test('401 invalidates before parsing even for malformed bodies; 403 never invalidates', async (context) => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const target = new EventTarget(); let invalidations = 0; let status = 401; let content = '{';
  target.addEventListener('pixel-store-admin-session-invalid', () => invalidations++);
  Object.defineProperty(globalThis, 'window', { configurable: true, value: target });
  context.mock.method(globalThis, 'fetch', async () => new Response(content, { status, headers: { 'x-request-id': 'header-id' } }));
  try {
    await assert.rejects(apiRequest('/test'), (error: unknown) => error instanceof ApiError && error.status === 401 && error.requestId === 'header-id');
    assert.equal(invalidations, 1);
    status = 403;
    await assert.rejects(apiRequest('/test'), (error: unknown) => error instanceof ApiError && error.status === 403);
    content = JSON.stringify({ requestId: 'body-id', error: { code: 'FORBIDDEN', message: 'Access denied' } });
    await assert.rejects(apiRequest('/test'), (error: unknown) => error instanceof ApiError && error.status === 403 && error.code === 'FORBIDDEN' && error.requestId === 'body-id' && error.message === 'Access denied');
    assert.equal(invalidations, 1);
  } finally {
    if (previous) Object.defineProperty(globalThis, 'window', previous);
    else Reflect.deleteProperty(globalThis, 'window');
  }
});

test('valid responses preserve data, request IDs and credentialed requests', async (context) => {
  const fetchMock = context.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({ requestId: 'body-id', data: { value: 0 } }), { status: 200 }));
  assert.deepEqual(await apiRequest('/test'), { data: { value: 0 }, requestId: 'body-id' });
  assert.equal(fetchMock.mock.calls[0].arguments[1]?.credentials, 'include');
});
