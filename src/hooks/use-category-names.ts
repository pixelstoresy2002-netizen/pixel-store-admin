'use client';

import { useEffect, useState } from 'react';
import { fetchResource, type ResourceRecord } from '@/lib/admin-resources';

export function useCategoryNames(ids: string[]) {
  const [names, setNames] = useState(() => new Map<string, ResourceRecord | null>());
  const missing = [...new Set(ids.filter(id => !names.has(id)))].sort().join(',');
  useEffect(() => {
    if (!missing) return;
    const wanted = new Set(missing.split(','));
    const controller = new AbortController();
    async function resolveNames() {
      const found: ResourceRecord[] = [];
      for (let page = 1; page <= 10000; page++) {
        const data = await fetchResource('categories', page, controller.signal, undefined, 50);
        if (controller.signal.aborted || data.pagination.page !== page) return;
        for (const row of data.items) if (wanted.delete(row.id)) found.push(row);
        if (!wanted.size || page >= data.pagination.totalPages) break;
      }
      if (!controller.signal.aborted) setNames(previous => new Map([...previous,
        ...[...wanted].map(id => [id, null] as const), ...found.map(row => [row.id, row] as const)]));
    }
    // A missing label must never remove its ID from the form.
    void resolveNames().catch(() => {
      if (!controller.signal.aborted) setNames(previous => new Map([...previous, ...missing.split(',').map(id => [id, null] as const)]));
    });
    return () => controller.abort();
  }, [missing]);
  return names;
}
