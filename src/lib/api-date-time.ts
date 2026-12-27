export function isApiDateTime(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const match = /^(\d{4}-\d{2}-\d{2})T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/i.exec(value);
  if (!match || !Number.isFinite(Date.parse(value))) return false;
  // Date.parse rolls some impossible dates into the following month.
  const calendarDay = new Date(match[1] + 'T00:00:00Z');
  return Number.isFinite(calendarDay.getTime()) && calendarDay.toISOString().startsWith(match[1] + 'T');
}
