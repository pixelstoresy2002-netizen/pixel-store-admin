'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { listDestination } from '@/lib/admin-routing';

export function useManagementRoute(base: string) {
  const router = useRouter();
  const params = useSearchParams();
  const query = params.toString();
  const list = base + (query ? '?' + query : '');
  const back = listDestination(base, params.get('from'));
  return {
    params,
    back,
    finish: () => router.replace(back),
    link: (action: string) => base + '/' + action + (query ? '?from=' + encodeURIComponent(list) : ''),
  };
}

export function listPage(value: string | null) {
  const page = Number(value);
  return Number.isSafeInteger(page) && page >= 1 && page <= 10000 ? page : 1;
}

export function updateListUrl(changes: Record<string, string | number>) {
  const next = new URL(window.location.href);
  for (const [key, value] of Object.entries(changes)) {
    if (value === '' || (key === 'page' && value === 1)) next.searchParams.delete(key);
    else next.searchParams.set(key, String(value));
  }
  if (next.href === window.location.href) return false;
  window.history.replaceState(null, '', next.pathname + next.search);
  return true;
}
