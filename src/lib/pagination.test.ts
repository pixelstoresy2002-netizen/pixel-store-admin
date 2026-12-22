import assert from 'node:assert/strict';
import test from 'node:test';
import { paginationState } from './pagination.ts';

test('pagination remains navigable after the result set shrinks', () => {
  assert.deepEqual(paginationState(1, 0), { lastPage: 1, show: false, canPrevious: false, canNext: false });
  assert.deepEqual(paginationState(1, 3), { lastPage: 3, show: true, canPrevious: false, canNext: true });
  assert.deepEqual(paginationState(3, 1), { lastPage: 1, show: true, canPrevious: true, canNext: false });
  assert.deepEqual(paginationState(2, 0), { lastPage: 1, show: true, canPrevious: true, canNext: false });
});
