type CategoryNode = { id: string; parentId?: unknown; isActive?: unknown };

export function isSelectableRoot(row?: CategoryNode | null) {
  return row?.parentId === null && row.isActive === true;
}

// Preview only. A duplicate ID, broken path or inactive ancestor cannot establish inheritance.
export function activeCategoryRoot(rows: readonly CategoryNode[], categoryId: string): string | undefined {
  const byId = new Map<string, CategoryNode | undefined>();
  for (const row of rows) byId.set(row.id, byId.has(row.id) ? undefined : row);
  const visited = new Set<string>();
  let row = byId.get(categoryId);
  while (row?.isActive === true && !visited.has(row.id)) {
    if (row.parentId === null) return row.id;
    if (typeof row.parentId !== 'string') return undefined;
    visited.add(row.id);
    row = byId.get(row.parentId);
  }
}
