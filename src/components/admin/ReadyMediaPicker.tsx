'use client';
import { selectorPageSize } from '@/lib/pagination';
import PaginationControls from '@/components/PaginationControls';
import { mediaLabel } from '@/lib/media-label';

import { useEffect, useId, useRef, useState } from 'react';
import { ApiError } from '@/lib/api';
import { fetchMedia, type ManagedMedia } from '@/lib/admin-media';
import type { Language } from '@/types/api';
import SafeImage from './SafeImage';
import { CenteredDialog } from '@/components/CenteredDialog';

export default function ReadyMediaPicker({ lang, selectedIds, selectedUrls = [], full = false, singleImageLabel, onUpload, onSelect }: {
  lang: Language; selectedIds: string[]; selectedUrls?: string[]; full?: boolean; singleImageLabel?: string; onUpload?: () => void; onSelect: (media: ManagedMedia) => void;
}) {
  const ar = lang === 'ar';
  const panelId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ data: Awaited<ReturnType<typeof fetchMedia>> } | { error: unknown } | null>(null);
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    void fetchMedia(page, controller.signal, selectorPageSize)
      .then((data) => { if (!controller.signal.aborted) setResult({ data }); })
      .catch((error: unknown) => { if (!controller.signal.aborted) setResult({ error }); });
    return () => controller.abort();
  }, [open, page, attempt]);

  const ready = result && 'data' in result ? result.data.items.filter((item) => item.status === 'READY') : [];
  function changePage(next: number) { setResult(null); setPage(next); }
  const choices = <div id={panelId} className={singleImageLabel ? 'media-dialog-body space-y-2' : 'space-y-2'}>
    {onUpload && <button type="button" className="admin-action admin-action-secondary"
      onClick={() => { setOpen(false); onUpload(); }}>{ar ? 'رفع صورة' : 'Upload image'}</button>}
    {!result ? <p role="status">{ar ? 'جارٍ تحميل الوسائط…' : 'Loading media…'}</p>
      : 'error' in result ? <p role="alert">{result.error instanceof ApiError && result.error.status === 403
        ? (ar ? 'لا تملك صلاحية عرض الوسائط.' : 'Access to managed media was denied.') : (ar ? 'تعذّر تحميل الوسائط.' : 'Could not load media.')}
        {result.error instanceof ApiError && result.error.requestId && <> <bdi>{result.error.requestId}</bdi></>}
        <button type="button" className="ms-2 underline" onClick={() => { setResult(null); setAttempt(attempt + 1); }}>{ar ? 'إعادة المحاولة' : 'Retry'}</button>
      </p> : <>
        {ready.length ? <ul className={singleImageLabel ? 'grid grid-cols-2 gap-2 sm:grid-cols-3' : undefined}>{ready.map((item, index) => {
          const label = mediaLabel(item.mimeType, (page - 1) * result.data.pagination.limit + index + 1, lang);
          const selected = selectedIds.includes(item.id) || (!!item.url && selectedUrls.includes(item.url));
          if (singleImageLabel) return <li key={item.id}>
            <button type="button" disabled={selected || full} className="image-choice"
              aria-label={(selected ? (ar ? 'الصورة المختارة' : 'Selected') : (ar ? 'اختيار' : 'Select')) + ' ' + label}
              onClick={() => { onSelect(item); setOpen(false); trigger.current?.focus(); }}>
              <SafeImage url={item.url} alt="" lang={lang} />
              <span>{selected ? (ar ? 'الصورة المختارة' : 'Selected image') : label}</span>
            </button>
          </li>;
          const action = selected ? (ar ? 'مضافة' : 'Added') : (ar ? 'إضافة' : 'Add');
          return <li key={item.id} className="flex flex-wrap items-center gap-2 py-1">
            <div className="w-24"><SafeImage key={item.url} url={item.url} alt="" lang={lang} /></div>
            <bdi className="break-all text-xs">{label}</bdi>
            <button type="button" aria-label={action + ' ' + label} disabled={selected || full}
              onClick={() => onSelect(item)} className="rounded border px-2 disabled:opacity-40">{action}</button>
          </li>;
        })}</ul> : <p>{ar ? 'لا توجد صور جاهزة في هذه الصفحة.' : 'No available images on this page.'}</p>}
        <PaginationControls page={page} totalPages={result.data.pagination.totalPages} lang={lang} onPage={changePage} />
      </>}
    </div>;
  return <div className="space-y-2">
    <button ref={trigger} type="button" aria-expanded={open} aria-haspopup={singleImageLabel ? 'dialog' : undefined} aria-controls={open ? panelId : undefined} className="admin-action admin-action-secondary"
      onClick={() => { setResult(null); setOpen(!open); }}>
      {singleImageLabel ? singleImageLabel
        : open ? (ar ? 'إخفاء الوسائط' : 'Hide media') : (ar ? 'اختيار من الوسائط' : 'Choose managed media')}
    </button>
    {open && (singleImageLabel ? <CenteredDialog lang={lang} title={ar ? 'اختيار من المكتبة' : 'Choose from library'}
      returnFocus={trigger} onClose={() => setOpen(false)}>{choices}</CenteredDialog> : choices)}
  </div>;
}
