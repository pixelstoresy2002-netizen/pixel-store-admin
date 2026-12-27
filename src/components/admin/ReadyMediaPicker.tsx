'use client';

import { useEffect, useId, useState } from 'react';
import { ApiError } from '@/lib/api';
import { fetchMedia, type ManagedMedia } from '@/lib/admin-media';
import type { Language } from '@/types/api';
import SafeImage from './SafeImage';

export default function ReadyMediaPicker({ lang, selectedIds, full = false, onSelect }: {
  lang: Language; selectedIds: string[]; full?: boolean; onSelect: (media: ManagedMedia) => void;
}) {
  const ar = lang === 'ar';
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ data: Awaited<ReturnType<typeof fetchMedia>> } | { error: unknown } | null>(null);
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    void fetchMedia(page, controller.signal)
      .then((data) => { if (!controller.signal.aborted) setResult({ data }); })
      .catch((error: unknown) => { if (!controller.signal.aborted) setResult({ error }); });
    return () => controller.abort();
  }, [open, page, attempt]);

  const ready = result && 'data' in result ? result.data.items.filter((item) => item.status === 'READY') : [];
  function changePage(next: number) { setResult(null); setPage(next); }
  return <div className="space-y-2">
    <button type="button" aria-expanded={open} aria-controls={open ? panelId : undefined} className="rounded border px-3 py-2"
      onClick={() => { setResult(null); setOpen(!open); }}>
      {open ? (ar ? 'إخفاء الوسائط' : 'Hide media') : (ar ? 'اختيار من الوسائط' : 'Choose managed media')}
    </button>
    {open && <div id={panelId} className="space-y-2">{!result ? <p role="status">{ar ? 'جارٍ تحميل الوسائط…' : 'Loading media…'}</p>
      : 'error' in result ? <p role="alert">{result.error instanceof ApiError && result.error.status === 403
        ? (ar ? 'لا تملك صلاحية عرض الوسائط.' : 'Access to managed media was denied.') : (ar ? 'تعذّر تحميل الوسائط.' : 'Could not load media.')}
        {result.error instanceof ApiError && result.error.requestId && <> <bdi>{result.error.requestId}</bdi></>}
        <button type="button" className="ms-2 underline" onClick={() => { setResult(null); setAttempt(attempt + 1); }}>{ar ? 'إعادة المحاولة' : 'Retry'}</button>
      </p> : <>
        {ready.length ? <ul>{ready.map((item) => {
          const selected = selectedIds.includes(item.id);
          const action = selected ? (ar ? 'مضافة' : 'Added') : (ar ? 'إضافة' : 'Add');
          return <li key={item.id} className="flex flex-wrap items-center gap-2 py-1">
            <div className="w-24"><SafeImage key={item.url} url={item.url} alt="" lang={lang} /></div>
            <bdi className="break-all text-xs">{item.publicId} · {item.id}</bdi>
            <button type="button" aria-label={action + ' (' + item.id + ')'} disabled={selected || full}
              onClick={() => onSelect(item)} className="rounded border px-2 disabled:opacity-40">{action}</button>
          </li>;
        })}</ul> : <p>{ar ? 'لا توجد صور جاهزة في هذه الصفحة.' : 'No READY images on this page.'}</p>}
        <div className="flex items-center gap-2">
          <button type="button" disabled={page <= 1} onClick={() => changePage(page - 1)} className="rounded border px-2 disabled:opacity-40">{ar ? 'السابق' : 'Previous'}</button>
          <span>{page}/{Math.max(1, result.data.pagination.totalPages)}</span>
          <button type="button" disabled={page >= Math.min(10000, result.data.pagination.totalPages)} onClick={() => changePage(page + 1)} className="rounded border px-2 disabled:opacity-40">{ar ? 'التالي' : 'Next'}</button>
        </div>
      </>}
    </div>}
  </div>;
}
