import test from 'node:test';
import assert from 'node:assert/strict';
import { displayDate, scheduleInstant, scheduleLocalValue } from './syria-time.ts';
import { readFileSync } from 'node:fs';

test('Syria display crosses midnight, localizes dates and preserves calendar-only values', () => {
  const instant = '2027-01-01T22:15:00Z';
  assert.equal(displayDate(instant, 'en'), displayDate('2027-01-02T01:15:00+03:00','en'));
  assert.match(displayDate(instant,'en'), /2 Jan 2027.*01:15/);
  assert.equal(displayDate('2027-01-01','en'),'1 Jan 2027');
  assert.equal(displayDate('2027-02-30','en'),'—');
  assert.notEqual(displayDate(instant,'ar'), displayDate(instant,'en'));
  for (const lang of ['ar','en'] as const) assert.doesNotMatch(displayDate(instant,lang), /GMT|UTC|غرينتش/);
});

test('offer editor preserves unchanged scheduling instants, fractional seconds and historical offsets', () => {
  const instant = '2027-01-01T23:00:00.123456+01:00';
  const local = scheduleLocalValue(instant);
  assert.equal(local, '2027-01-02T01:00:00.123');
  assert.equal(scheduleInstant(local, instant),instant);
  assert.equal(scheduleInstant('2027-01-02T01:05'), '2027-01-01T22:05:00.000Z');
  assert.equal(scheduleInstant('2020-01-01T12:00'), '2020-01-01T10:00:00.000Z');
  assert.equal(scheduleInstant('2020-03-27T00:30'),null);
  assert.equal(scheduleInstant('2020-10-29T23:30'),null);
  assert.equal(scheduleInstant('2027-02-30T12:00'),null);
});

test('shared interaction feedback covers enabled controls, keyboard focus and reduced motion', () => {
  const styles = readFileSync(new URL('../app/globals.css',import.meta.url),'utf8');
  assert.match(styles,/@media \(hover: hover\) and \(pointer: fine\)/);
  assert.match(styles,/button:enabled:not\(\.admin-action\), select:enabled, summary.*aria-disabled.*:hover/);
  assert.match(styles,/:focus-visible\s*\{\s*outline:/);
  assert.match(styles,/a\[href\]:not\(\.admin-action,\.edit-icon,\.resource-card-link,nav a\)\):hover\s*\{[^}]*text-decoration: underline/);
  assert.match(styles,/@media \(prefers-reduced-motion: reduce\)[^}]*transition: none/);
});

test('primary actions share pressed and disabled states and resource editor links focus the whole card', () => {
  const css = readFileSync(new URL('../app/globals.css',import.meta.url),'utf8');
  assert.match(css,/\.resource-card-link \{[^}]*position: absolute; inset: 0;[^}]*border-radius: var\(--card-radius\)/);
  assert.match(css,/\.admin-action-primary:is\(a\[href\], button:enabled\):active/);
  assert.match(css,/\.admin-action-primary:disabled \{[^}]*opacity:/);
  assert.doesNotMatch(css,/\.view-products\b/);
});
