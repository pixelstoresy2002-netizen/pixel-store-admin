import assert from 'node:assert/strict';
import test from 'node:test';
import { createAuthClient } from 'better-auth/react';
import { confirmLoginSession } from './login-session.ts';

test('confirms a session only after a successful sign-in', async () => {
  const calls: string[] = [];
  const result = await confirmLoginSession(async () => { calls.push('sign-in'); return {}; }, async () => { calls.push('session'); return { data: { user: { id: 'user' } } }; });
  assert.equal(result, 'confirmed');
  assert.deepEqual(calls, ['sign-in', 'session']);
});

test('null session does not confirm login', async () => {
  assert.equal(await confirmLoginSession(async () => ({}), async () => ({ data: null })), 'no-session');
});

test('Better Auth React client preserves the credentialed email, session and sign-out contract', async () => {
  const baseURL = 'https://api.example.invalid';
  const requests: Request[] = [];
  const client = createAuthClient({ baseURL, fetchOptions: {
    credentials: 'include',
    customFetchImpl: async (input, init) => {
      const request = new Request(input, init);
      requests.push(request);
      return Response.json(request.method === 'GET' ? null : {});
    },
  } });
  const fields = { email: 'admin@example.invalid', password: 'test-only' };
  assert.equal(await confirmLoginSession(() => client.signIn.email(fields), () => client.getSession()), 'no-session');
  assert.equal((await client.signOut()).error, null);
  assert.deepEqual(requests.map(r => [r.method, r.url, r.credentials]), [
    ['POST', baseURL + '/api/auth/sign-in/email', 'include'],
    ['GET', baseURL + '/api/auth/get-session', 'include'],
    ['POST', baseURL + '/api/auth/sign-out', 'include'],
  ]);
  assert.deepEqual(await requests[0].json(), fields);
});

test('sign-in and session errors do not confirm login', async () => {
  let checked = false;
  await assert.rejects(confirmLoginSession(async () => ({ error: { message: 'Invalid credentials' } }), async () => { checked = true; return {}; }), /Invalid credentials/);
  assert.equal(checked, false);
  await assert.rejects(confirmLoginSession(async () => ({}), async () => ({ error: { message: 'failed' } })), /Could not verify/);
  await assert.rejects(confirmLoginSession(async () => ({}), async () => { throw new Error('Network error'); }), /Network error/);
});
