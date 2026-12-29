'use client';
import { useCallback, useEffect, useId, useState, useRef } from 'react';
import Link from 'next/link';
import { listPage, updateListUrl } from '@/hooks/use-management-route';
import { useDashboard } from '@/providers/dashboard';
import { useManagementRoute } from '@/hooks/use-management-route';
import { ApiError } from '@/lib/api';
import { fetchMedia, type ManagedMedia } from '@/lib/admin-media';
import type { Pagination } from '@/types/api';
import { paginationState } from '@/lib/pagination';
import { safeBannerUrl } from '@/lib/public-banners';
import SafeImage from '@/components/admin/SafeImage';
import { mediaCopy } from './copy';
import { useUploadReceipt } from './UploadReceipt';
export default function MediaList() {
  const { lang } = useDashboard();
  const t = mediaCopy(lang);
  const titleId = useId();
  const route = useManagementRoute('/media');
  const receipt = useUploadReceipt();
  const page = listPage(route.params.get('page'));
  const sequence = useRef(0);
  const [data, setData] = useState<{ items: ManagedMedia[]; pagination: Pagination } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const load = useCallback(
    async (signal?: AbortSignal) => {
      const request = ++sequence.current;
      setLoading(true);
      setError(null);
      try {
        const result = await fetchMedia(page, signal);
        if (request === sequence.current && !signal?.aborted) {
          const last = Math.max(1, result.pagination.totalPages);
          if (page > last) {
            updateListUrl({ page: last });
            return;
          }
          setData(result);
        }
      } catch (reason) {
        if (request === sequence.current && !signal?.aborted) setError(reason);
      } finally {
        if (request === sequence.current && !signal?.aborted) setLoading(false);
      }
    },
    [page],
  );
  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => void load(controller.signal), 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [load]);
  const pages = paginationState(page, Math.min(10000, data?.pagination.totalPages ?? 0));
  return (
    <section dir={lang === 'ar' ? 'rtl' : 'ltr'} className="space-y-4 text-start">
      <h1 id={titleId} className="text-2xl font-black">
        {t.title}
      </h1>
      <p role="note" className="text-sm text-slate-600">
        {t.note}
      </p>
      <Link prefetch={false} href={route.link('upload')} className="font-bold underline">
        {t.upload}
      </Link>
      {receipt.item && (
        <div role="status" className="rounded-lg border bg-white p-3 text-sm">
          <strong>{lang === 'ar' ? 'تأكّد حفظ الصورة' : 'Image saved'}</strong>
          <p dir="ltr" className="break-all">
            {receipt.item.id} · {receipt.item.publicId}
          </p>
          <p>
            {receipt.item.mimeType} · {receipt.item.sizeBytes} B
          </p>
          <div className="mt-2 max-w-48">
            <SafeImage url={receipt.item.url} alt="" lang={lang} />
          </div>
        </div>
      )}
      {!error && (
        <button type="button" disabled={loading} onClick={() => void load()} className="rounded border px-2">
          {t.retry}
        </button>
      )}
      {Boolean(error) && (
        <p role="alert" className="rounded bg-rose-50 p-3 text-rose-800">
          {error instanceof ApiError && error.status === 403
            ? lang === 'ar'
              ? 'لا تملك صلاحية عرض الوسائط.'
              : 'Access to managed media was denied.'
            : lang === 'ar'
              ? 'تعذّر تحميل الوسائط.'
              : 'Could not load managed media.'}{' '}
          {error instanceof ApiError && error.requestId && <span dir="ltr">({error.requestId})</span>}{' '}
          <button type="button" onClick={() => void load()} className="font-bold underline">
            {t.retry}
          </button>
        </p>
      )}
      {loading ? (
        <p role="status">{t.loading}</p>
      ) : error || !data ? null : data.items.length ? (
        <ul className="space-y-2">
          {data.items.map((item) => (
            <li key={item.id} className="rounded-lg border bg-white p-3 text-sm">
              <div className="mb-2 max-w-48">
                <SafeImage key={`${item.id}:${item.url}`} url={item.url} alt="" lang={lang} />
              </div>
              <p className="break-all">{item.publicId}</p>
              <p>
                <b>{item.status}</b> · {item.mimeType} · {item.sizeBytes} B
              </p>
              <p dir="ltr" className="break-all">
                {item.id}
              </p>
              {safeBannerUrl(item.url) && (
                <a
                  aria-label={`${t.open} (${item.id})`}
                  href={safeBannerUrl(item.url)!}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="font-bold underline"
                >
                  {t.open}
                </a>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p>{t.empty}</p>
      )}
      {!error && !loading && data && pages.show && (
        <div className="flex gap-3">
          <button
            type="button"
            disabled={!pages.canPrevious}
            onClick={() => {
              sequence.current++;
              setLoading(true);
              updateListUrl({ page: page - 1 });
            }}
            className="rounded border px-3 py-1 disabled:opacity-40"
          >
            {t.previous}
          </button>
          <span>
            {t.page} {page}/{pages.lastPage}
          </span>
          <button
            type="button"
            disabled={!pages.canNext}
            onClick={() => {
              sequence.current++;
              setLoading(true);
              updateListUrl({ page: page + 1 });
            }}
            className="rounded border px-3 py-1 disabled:opacity-40"
          >
            {t.next}
          </button>
        </div>
      )}
    </section>
  );
}
