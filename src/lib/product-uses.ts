import { fetchResource, type ResourceList, type ResourceRecord } from './admin-resources.ts';
import { selectorPageSize } from './pagination.ts';

export function isSuitableUse(row: ResourceRecord | undefined, categoryId: string) {
  return row?.isActive === true && Array.isArray(row.categoryIds) && row.categoryIds.includes(categoryId);
}

// Taxonomy has no category filter. Keep its stable order and only read far enough
// to resolve the selections and the next page of directly applicable matches.
export async function readProductUses(categoryId: string, selected: string[], page: number, query: string,
  cache: Map<number, ResourceList>, signal?: AbortSignal, previewRoot?: string) {
  const rows = new Map<string, ResourceRecord>();
  const matches: ResourceRecord[] = [];
  const inherited: ResourceRecord[] = [];
  let applicable = 0;
  const term = query.trim().toLowerCase();
  for (let source = 1; source <= 10000; source++) {
    const batch = cache.get(source) ?? await fetchResource('use-case-tags', source, signal, undefined, selectorPageSize);
    signal?.throwIfAborted();
    if (batch.pagination.page !== source) break;
    cache.set(source, batch);
    for (const row of batch.items) {
      if (rows.has(row.id)) throw new Error('Product uses changed. Reload the list.');
      rows.set(row.id, row);
      if (isSuitableUse(row, categoryId)) {
        applicable++;
        if ([row.nameAr, row.nameEn].some(name => String(name).toLowerCase().includes(term))) matches.push(row);
      } else if (previewRoot && previewRoot !== categoryId && isSuitableUse(row, previewRoot)) inherited.push(row);
    }
    const complete = source >= batch.pagination.totalPages;
    const searchable = applicable > 7;
    if (complete || (!previewRoot && selected.every(id => rows.has(id)) && (page === 0 || (searchable && matches.length > page * selectorPageSize)))) {
      return { rows, items: page ? matches.slice((page - 1) * selectorPageSize, page * selectorPageSize) : [], searchable, inherited,
        totalPages: Math.max(1, Math.ceil(matches.length / selectorPageSize)), complete };
    }
  }
  throw new Error('Product uses could not be verified.');
}
