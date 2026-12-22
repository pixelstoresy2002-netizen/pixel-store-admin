import assert from 'node:assert/strict';
import test from 'node:test';
import { dashboardOverview } from './dashboard-overview.ts';

test('overview states analytics are unavailable in both languages and links only to existing sections', () => {
  for (const lang of ['ar', 'en'] as const) {
    const overview = dashboardOverview(lang);
    assert.match(overview.unavailable, lang === 'ar' ? /غير متاحة/ : /unavailable/);
    assert.deepEqual(overview.cards.map((card) => card.destination), ['products', 'requests']);
    assert.ok(overview.cards.every((card) => card.title && card.description && card.action));
  }
});
