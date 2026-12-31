import { isSelectableRoot } from './category-tree.ts';
import { fetchResource, type ResourceRecord } from './admin-resources.ts';

export async function loadUseCategories(signal?: AbortSignal) {
  const rows = new Map<string, ResourceRecord>();
  for (let page = 1; page <= 10000; page++) {
    const data = await fetchResource('categories', page, signal, undefined, 50);
    if (data.pagination.page !== page) throw new Error('Unexpected category page');
    for (const row of data.items) {
      if (rows.has(row.id)) throw new Error('Duplicate category');
      rows.set(row.id, row);
    }
    if (page >= data.pagination.totalPages) {
      if (rows.size !== data.pagination.total) throw new Error('Incomplete category directory');
      return rows;
    }
  }
  throw new Error('Category page limit exceeded');
}

// An unknown or cyclic path cannot rule out a link below the root being removed.
export function removalIssue(rootId: string, retained: string[], rows: Map<string, ResourceRecord>) {
  for (const id of retained) {
    const visited = new Set<string>();
    let row = rows.get(id);
    while (row && !visited.has(row.id)) {
      if (row.id === rootId) return 'assigned' as const;
      if (row.parentId === null) break;
      visited.add(row.id);
      row = rows.get(String(row.parentId));
    }
    if (!row || visited.has(row.id)) return 'unavailable' as const;
  }
}

export const categoryFeedback = {
  stillAssigned: { ar: 'أُلغي اختيار الفئة الرئيسية. ما زال الاستخدام مرتبطاً بفئة فرعية فيها.', en: 'Main category selection cleared. A subcategory still uses it.' },
  assigned: { ar: 'لا يمكن إلغاء هذه الفئة الآن لأن الاستخدام مرتبط بإحدى فئاتها الفرعية.', en: 'This category cannot be cleared while one of its subcategories uses it.' },
  unavailable: { ar: 'تعذّر التحقق من الفئات. يمكنك متابعة تعديل الاسم والحالة.', en: 'The categories could not be verified. You can still edit the names and status.' },
  limit: { ar: 'تم بلوغ الحد الأقصى للفئات.', en: 'The category limit has been reached.' },
};

export class CategorySelectionError extends Error {
  readonly reason: keyof typeof categoryFeedback;
  constructor(reason: keyof typeof categoryFeedback) { super(reason); this.reason = reason; }
}

// Moving a category need not change the use's version. Recheck the changed selections before writing.
export async function checkCategoryChanges(original: readonly string[], selected: string[]) {
  const added = selected.filter(id => !original.includes(id));
  const removed = original.filter(id => !selected.includes(id));
  if (!removed.length && !added.length) return;
  const rows = await loadUseCategories();
  if (added.some(id => !isSelectableRoot(rows.get(id)))) throw new CategorySelectionError('unavailable');
  if (selected.some(id => rows.get(id)?.isActive !== true)) throw new CategorySelectionError('unavailable');
  for (const id of removed) {
    const root = rows.get(id);
    if (!root || !isSelectableRoot(root)) throw new CategorySelectionError('unavailable');
    const reason = removalIssue(id, selected, rows);
    if (reason) throw new CategorySelectionError(reason);
  }
}
