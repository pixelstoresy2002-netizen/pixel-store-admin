import assert from 'node:assert/strict';
import test from 'node:test';
import { SUPPORTED_MVP_COMMIT, verifyBackendMvp } from './backend-version.ts';

test('only the configured API exact verified Vercel release permits guarded operations', async (context) => {
  let body: unknown = { source: 'VERCEL_GIT_COMMIT_SHA', commit: SUPPORTED_MVP_COMMIT };
  const mock = context.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify(body), { status: 200 }));
  assert.equal(await verifyBackendMvp(), true);
  for (const commit of ['f42833ec64588a6a5d147d881fd910feaaf71123', 'edc2b33f3c6a5fc1aba0eabfcf91429aacb9a005']) {
    body = { source: 'VERCEL_GIT_COMMIT_SHA', commit };
    assert.equal(await verifyBackendMvp(), true);
  }
  assert.match(String(mock.mock.calls[0].arguments[0]), /\/api\/version$/);
  assert.equal(mock.mock.calls[0].arguments[1]?.redirect, 'error');
  for (body of [null, {}, { source: 'VERCEL_GIT_COMMIT_SHA', commit: null }, { source: 'other', commit: SUPPORTED_MVP_COMMIT }, { source: 'VERCEL_GIT_COMMIT_SHA', commit: 'f'.repeat(40) }]) assert.equal(await verifyBackendMvp(), false);
});

test('unavailable or malformed version responses block writes', async (context) => {
  let mode = 'invalid';
  context.mock.method(globalThis, 'fetch', async () => { if (mode === 'network') throw new Error('offline'); return new Response(mode === 'invalid' ? '{' : '{}', { status: mode === 'status' ? 503 : 200 }); });
  for (mode of ['invalid', 'status', 'network']) assert.equal(await verifyBackendMvp(), false);
});
