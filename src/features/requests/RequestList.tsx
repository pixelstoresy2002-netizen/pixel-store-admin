'use client';
import { searchHints } from '@/lib/search-hints';
import { ClearFilters } from '@/components/ClearFilters';
import { PageHeader } from '@/components/PageHeader';
import AdminSelect from '@/components/AdminSelect';
import PaginationControls from '@/components/PaginationControls';
import { useCallback, useEffect, useRef, useState } from 'react';
import { listPage, updateListUrl, useManagementRoute } from '@/hooks/use-management-route';
import { useDashboard } from '@/providers/dashboard';
import { apiRequest } from '@/lib/api';
import {
  normalizeRequestList,
  requestListQuery,
  hasRequestFilters,
  requestStatuses as statuses,
} from '@/lib/request-history';
import { paginationState } from '@/lib/pagination';
import type { CustomerRequestStatus, Pagination, AdminCustomerRequest } from '@/types/api';
import { labels, copy, errorText } from './presentation';
import CustomerRequestCard from './CustomerRequestCard';
export default function RequestList() {
  const { lang } = useDashboard();
  const route = useManagementRoute('/requests');
  const search = route.params.get('q') ?? '';
  const candidate = route.params.get('status') as CustomerRequestStatus;
  const status = statuses.includes(candidate) ? candidate : '';
  const page = listPage(route.params.get('page'));
  const t = copy[lang];
  const [data, setData] = useState<{ items: AdminCustomerRequest[]; pagination: Pagination }>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const requestRef = useRef(0);
  const searchRef = useRef<HTMLInputElement>(null);
  const load = useCallback(
    async (signal?: AbortSignal) => {
      const request = ++requestRef.current;
      setLoading(true);
      setError(null);
      try {
        const response = await apiRequest<unknown>(
          `/api/admin/customer-requests?${requestListQuery(page, search, status)}`,
          {},
          signal,
        );
        if (request !== requestRef.current || signal?.aborted) return;
        const result = normalizeRequestList(response.data);
        const lastPage = Math.max(1, result.pagination.totalPages);
        if (page > lastPage) {
          requestRef.current++;
          updateListUrl({ page: lastPage });
          return;
        }
        setData(result);
      } catch (reason) {
        if (request === requestRef.current && !signal?.aborted) setError(reason ?? new Error('Unknown'));
      } finally {
        if (request === requestRef.current && !signal?.aborted) setLoading(false);
      }
    },
    [page, search, status],
  );
  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => void load(controller.signal), 180);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [load]);
  function change(values: Record<string, string | number>) {
    if (updateListUrl({ page: 1, ...values })) {
      requestRef.current++;
      setLoading(true);
    }
  }
  const pages = paginationState(page, Math.min(10000, data?.pagination.totalPages ?? 0));
  return (
    <section dir={lang === 'ar' ? 'rtl' : 'ltr'} className="space-y-4 text-start">
      <div>
        <PageHeader title={t.title} />
        {!loading && !error && data && (
          <p role="status" className="text-sm text-slate-500">
            {lang === 'ar' ? 'عدد النتائج' : 'Results'}:{' '}
            {new Intl.NumberFormat(lang === 'ar' ? 'ar' : 'en-US').format(data.pagination.total)}
          </p>
        )}
      </div>
      <div className="admin-filter-toolbar" role="search" aria-label={t.search}>
        <label className="admin-filter-search">
          {t.search}
          <input
            type="search"
            ref={searchRef}
            maxLength={120}
            dir={lang === 'ar' ? 'rtl' : 'ltr'} placeholder={searchHints.requests[lang]}
            value={search}
            onChange={(event) => change({ q: event.target.value })}
            className="w-full"
          />
        </label>
        <label htmlFor="request-status-filter">
          {t.filter}
          <AdminSelect lang={lang}
            id="request-status-filter"
            value={status}
            onChange={(event) => change({ status: event.target.value })}
            className="admin-filter"
          >
            <option value="">{t.all}</option>
            {statuses.map((value) => (
              <option key={value} value={value}>
                {labels[value][lang]}
              </option>
            ))}
          </AdminSelect>
        </label>
        <ClearFilters active={hasRequestFilters(search, status)} lang={lang}
          onClear={() => { change({ q: '', status: '' }); searchRef.current?.focus(); }} />
      </div>
      {Boolean(error) && (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          {errorText(error, lang)}{' '}
          <button type="button" onClick={() => void load()} className="font-bold underline">
            {t.retry}
          </button>
        </div>
      )}
      {loading ? (
        <p role="status">{t.loading}</p>
      ) : (
        !error &&
        data && (
          <div className="space-y-3">
            {data.items.map((item) => (
              <CustomerRequestCard key={item.id} item={item} lang={lang} href={route.link(item.id + '/edit')} />
            ))}
            {!data.items.length && <p>{t.empty}</p>}
          </div>
        )
      )}
      {!loading && !error && data && pages.show && (
        <PaginationControls page={page} totalPages={pages.lastPage} lang={lang} onPage={next => change({ page: next })} />
      )}
    </section>
  );
}
