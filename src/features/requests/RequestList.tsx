'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { listPage, updateListUrl } from '@/hooks/use-management-route';
import { useDashboard } from '@/providers/dashboard';
import { useManagementRoute } from '@/hooks/use-management-route';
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
import RequestHistoryDetails from '@/components/admin/RequestHistoryDetails';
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
    <section dir={lang === 'ar' ? 'rtl' : 'ltr'} className="space-y-5 text-start">
      <div>
        <h1 className="text-2xl font-black">{t.title}</h1>
        {!loading && !error && data && (
          <p role="status" className="text-sm text-slate-500">
            {lang === 'ar' ? 'عدد النتائج' : 'Results'}:{' '}
            {new Intl.NumberFormat(lang === 'ar' ? 'ar' : 'en-US').format(data.pagination.total)}
          </p>
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium">
          {t.search}
          <input
            maxLength={120}
            value={search}
            onChange={(event) => change({ q: event.target.value })}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
          />
        </label>
        <label className="text-sm font-medium">
          {t.filter}
          <select
            value={status}
            onChange={(event) => change({ status: event.target.value })}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
          >
            <option value="">{t.all}</option>
            {statuses.map((value) => (
              <option key={value} value={value}>
                {labels[value][lang]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <button
        type="button"
        disabled={!hasRequestFilters(search, status)}
        onClick={() => change({ q: '', status: '' })}
        className="rounded-lg border px-3 py-2 text-sm font-semibold disabled:opacity-50"
      >
        {lang === 'ar' ? 'إعادة ضبط التصفية' : 'Reset filters'}
      </button>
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
              <article key={item.id} className="rounded-xl border bg-white p-5">
                <h2 className="font-bold">{item.productName?.[lang] || item.productName?.ar || '—'}</h2>
                <p>
                  {item.productSku} · {new Date(item.createdAt).toLocaleString(lang)} ·{' '}
                  {labels[item.status][lang]}
                </p>
                <p>
                  {item.customerName} · <bdi>{item.customerPhone}</bdi>
                </p>
                {item.note && <p>{item.note}</p>}
                <RequestHistoryDetails lang={lang} item={item} />
                <Link prefetch={false} href={route.link(item.id + '/edit')} className="font-bold underline">
                  {lang === 'ar' ? 'تعديل الطلب' : 'Edit request'}
                </Link>
              </article>
            ))}
            {!data.items.length && <p>{t.empty}</p>}
          </div>
        )
      )}
      {!loading && !error && data && pages.show && (
        <div className="flex justify-center gap-3">
          <button
            type="button"
            aria-label={t.previous}
            disabled={!pages.canPrevious}
            onClick={() => change({ page: page - 1 })}
            className="rounded border px-3 py-1 disabled:opacity-50"
          >
            {lang === 'ar' ? '→' : '←'}
          </button>
          <span dir="ltr">
            {page}/{pages.lastPage}
          </span>
          <button
            type="button"
            aria-label={t.next}
            disabled={!pages.canNext}
            onClick={() => change({ page: page + 1 })}
            className="rounded border px-3 py-1 disabled:opacity-50"
          >
            {lang === 'ar' ? '←' : '→'}
          </button>
        </div>
      )}
    </section>
  );
}
