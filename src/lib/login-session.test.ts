import assert from 'node:assert/strict';
import test from 'node:test';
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

test('sign-in and session errors do not confirm login', async () => {
  let checked = false;
  await assert.rejects(confirmLoginSession(async () => ({ error: { message: 'Invalid credentials' } }), async () => { checked = true; return {}; }), /Invalid credentials/);
  assert.equal(checked, false);
  await assert.rejects(confirmLoginSession(async () => ({}), async () => ({ error: { message: 'failed' } })), /Could not verify/);
  await assert.rejects(confirmLoginSession(async () => ({}), async () => { throw new Error('Network error'); }), /Network error/);
});
