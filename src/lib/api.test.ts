import assert from 'node:assert/strict';
import test from 'node:test';

import { invalidatesSession, queryString } from './api.ts';

test('API query construction omits empty values and preserves supported filters', () => {
  assert.equal(queryString({ page: 2, q: 'ROG', active: true, ignored: '', none: undefined }), 'page=2&q=ROG&active=true');
});

test('only an unauthenticated status triggers session invalidation', () => {
  assert.equal(invalidatesSession(401), true);
  for (const status of [200, 400, 403, 404, 409, 500, 503]) assert.equal(invalidatesSession(status), false);
});
