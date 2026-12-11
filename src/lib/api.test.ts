import assert from 'node:assert/strict';
import test from 'node:test';

import { queryString } from './api.ts';

test('API query construction omits empty values and preserves supported filters', () => {
  assert.equal(queryString({ page: 2, q: 'ROG', active: true, ignored: '', none: undefined }), 'page=2&q=ROG&active=true');
});
