import { isApiDateTime } from './api-date-time.ts';
import type { Language } from '../types/api.ts';

const zone = 'Asia/Damascus';
const parts = new Intl.DateTimeFormat('en-GB', {
  timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});

export function displayDate(value: string, lang: Language) {
  const calendar = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const instant = calendar ? value + 'T00:00:00Z' : value;
  if (!isApiDateTime(instant)) return '—';
  return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-SY' : 'en-GB', {
    dateStyle: 'medium', timeStyle: calendar ? undefined : 'short', timeZone: calendar ? 'UTC' : zone,
  }).format(new Date(instant));
}

export function scheduleLocalValue(instant: string) {
  if (!isApiDateTime(instant)) return '';
  const date = new Date(instant);
  const p = Object.fromEntries(parts.formatToParts(date).map(part => [part.type, part.value]));
  return p.year + '-' + p.month + '-' + p.day + 'T' + p.hour + ':' + p.minute + ':' + p.second + date.toISOString().slice(19, 23);
}

// Check both offsets on transition days and reject skipped or ambiguous wall times.
export function scheduleInstant(local: string, original = '') {
  const match = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/.exec(local);
  if (!match) return null;
  const wall = match[1] + ':' + (match[2] ?? '00') + '.' + (match[3] ?? '').padEnd(3, '0');
  if (!isApiDateTime(wall + 'Z')) return null;
  if (original && scheduleLocalValue(original) === wall) return original;
  const anchor = Date.parse(wall + 'Z');
  const candidates = new Set<string>();
  for (const probe of [anchor - 86400000, anchor + 86400000]) {
    const offset = Date.parse(scheduleLocalValue(new Date(probe).toISOString()) + 'Z') - probe;
    const instant = new Date(anchor - offset).toISOString();
    if (scheduleLocalValue(instant) === wall) candidates.add(instant);
  }
  return candidates.size === 1 ? [...candidates][0] : null;
}
