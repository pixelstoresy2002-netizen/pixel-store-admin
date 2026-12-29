const taxonomy = '(?:categories|brands|use-case-tags)';
const collections = '(?:products|offers|banners|services|taxonomy/' + taxonomy + ')';
export const recordId = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const idPattern = recordId.source.slice(1, -1);
const dashboardPath = new RegExp(
  '^/(?:|' +
    collections +
    '(?:/new|/' +
    idPattern +
    '/edit)?|taxonomy|requests(?:/' +
    idPattern +
    '/edit)?|media(?:/upload)?|settings(?:/edit)?)$',
  'i',
);

export function safeDestination(value: string | null, fallback = '/') {
  if (!value || !value.startsWith('/') || value.startsWith('//') || /[\\\u0000-\u001f]/.test(value))
    return fallback;
  const path = value.split('?')[0];
  return dashboardPath.test(path) ? value : fallback;
}

export function listDestination(base: string, from: string | null) {
  const destination = safeDestination(from, base);
  const path = destination.split('?')[0];
  const tagContext = path === '/taxonomy/use-case-tags' || new RegExp('^/taxonomy/use-case-tags/' + idPattern + '/edit$', 'i').test(path);
  return path === base || (base === '/products' && tagContext) ? destination : base;
}

export function sectionActive(path: string, base: string) {
  return path === base || (base !== '/' && path.startsWith(base + '/'));
}

export async function findRecord<
  T extends { id: string },
  P extends { items: T[]; pagination: { page: number; totalPages: number } },
>(id: string, load: (page: number, signal: AbortSignal) => Promise<P>, signal: AbortSignal) {
  if (!recordId.test(id)) return null;
  for (let page = 1; ; page++) {
    signal.throwIfAborted();
    const result = await load(page, signal);
    signal.throwIfAborted();
    if (
      !Array.isArray(result.items) ||
      result.pagination.page !== page ||
      !Number.isSafeInteger(result.pagination.totalPages) ||
      result.pagination.totalPages < 0
    )
      throw new Error('Invalid paginated response');
    const item = result.items.find((row) => row.id.toLowerCase() === id.toLowerCase());
    if (item) return { item, result };
    if (page >= result.pagination.totalPages) return null;
    if (page === 10000) throw new Error('Record lookup exceeds the documented page limit');
  }
}
