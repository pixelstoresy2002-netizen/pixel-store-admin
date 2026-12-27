'use client';

import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { ApiError } from '@/lib/api';
import { completeUpload, fetchMedia, MediaValidationError, prepareUpload, rememberUpload, uploadMedia, type ManagedMedia, type UploadedMedia } from '@/lib/admin-media';
import { paginationState } from '@/lib/pagination';
import { safeBannerUrl } from '@/lib/public-banners';
import type { Language, Pagination } from '@/types/api';
import SafeImage from './SafeImage';

function uploadMessage(error: unknown, lang: Language) {
  const messages: Record<string, [string, string]> = {
    MEDIA_UPLOAD_PENDING: ['الرفع معلّق. اطلب مراجعة العملية قبل إعادة المحاولة.', 'The upload is pending. Request reconciliation before retrying.'],
    MEDIA_IDEMPOTENCY_CONFLICT: ['مفتاح الرفع مرتبط بملف آخر. راجع العملية مع المسؤول.', 'This key is associated with another file. Ask the owner to review the upload.'],
    ADMIN_MEDIA_UNAVAILABLE: ['تعذّرت معالجة الرفع. احتفظ بالملف وأعد المحاولة بنفس المفتاح.', 'The media service is unavailable. Keep the file and retry with the same key.'],
    MEDIA_NOT_CONFIGURED: ['إعداد خدمة الرفع على الخادم غير مكتمل.', 'The backend upload service is not configured.'],
    MEDIA_TOO_LARGE: ['الحد الأقصى لحجم الملف 3 MiB.', 'The file exceeds the 3 MiB limit.'],
    UNSUPPORTED_MEDIA_TYPE: ['اختر صورة بصيغة JPEG أو PNG أو WebP.', 'Choose a JPEG, PNG or WebP image.'],
    INVALID_IMAGE: ['تعذّر التحقق من محتوى الصورة. اختر ملفاً صالحاً.', 'The image content is invalid. Choose a valid file.'],
    VALIDATION_ERROR: ['رفض الخادم بيانات الرفع. راجع الملف قبل المحاولة.', 'The backend rejected the upload. Check the file before retrying.'],
    'Select a JPEG, PNG or WebP image up to 3 MiB.': ['اختر صورة JPEG أو PNG أو WebP بحجم لا يتجاوز 3 MiB.', 'Select a JPEG, PNG or WebP image up to 3 MiB.'],
    'The image signature does not match its type.': ['توقيع الملف لا يطابق نوع الصورة.', 'The file signature does not match its image type.'],
    'API version is not verified': ['تعذّر التحقق من إصدار API. أعد المحاولة.', 'Could not verify the API release. Try again.'],
  };
  const code = error instanceof ApiError ? error.code : typeof error === 'string' ? error : undefined;
  if (error instanceof ApiError && error.status === 403) return lang === 'ar' ? 'رفض الخادم صلاحية الرفع أو مصدر الطلب.' : 'Upload access or the Admin origin was denied.';
  const detail = messages[code ?? (error instanceof Error ? error.message : '')];
  return detail?.[lang === 'ar' ? 0 : 1] ?? (lang === 'ar' ? 'تعذّر تأكيد الرفع. عند إعادة المحاولة استخدم الملف نفسه ونفس مفتاح الرفع.' : 'Could not confirm the upload. Retry with the same file and upload key.');
}

export default function MediaManagement({ lang, ownerId, onEditingChange }: { lang: Language; ownerId: string; onEditingChange: (editing: boolean) => void }) {
  const titleId = useId(); const errorId = useId();
  const [data, setData] = useState<{ items: ManagedMedia[]; pagination: Pagination } | null>(null); const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true); const [error, setError] = useState<unknown>(null); const [file, setFile] = useState<File | null>(null);
  const [attempt, setAttempt] = useState<Awaited<ReturnType<typeof prepareUpload>> | null>(null);
  const [uploadError, setUploadError] = useState<unknown>(null);
  const [receipt, setReceipt] = useState<UploadedMedia | null>(null);
  const selection = useRef(0);
  const [uploading, setUploading] = useState(false); const uploadRef = useRef(false); const sequence = useRef(0); const inputRef = useRef<HTMLInputElement>(null);
  async function selectFile(next: File | null) {
    const selected = ++selection.current;
    setFile(next); setAttempt(null); setUploadError(null); setReceipt(null);
    if (!next) return;
    try {
      const upload = await prepareUpload(next, ownerId);
      if (selected !== selection.current) return;
      setAttempt(upload);
      setUploadError(upload.block ?? null);
    } catch (reason) { if (selected === selection.current) setUploadError(reason); }
  }
  const load = useCallback(async (signal?: AbortSignal) => { const request = ++sequence.current; setLoading(true); setError(null); try { const result = await fetchMedia(page, signal); if (request === sequence.current && !signal?.aborted) setData(result); } catch (reason) { if (request === sequence.current && !signal?.aborted) setError(reason); } finally { if (request === sequence.current && !signal?.aborted) setLoading(false); } }, [page]);
  useEffect(() => { const controller = new AbortController(); const timer = window.setTimeout(() => void load(controller.signal), 0); return () => { window.clearTimeout(timer); controller.abort(); }; }, [load]);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!file || !attempt || uploadRef.current || Boolean(attempt.block)) return;
    uploadRef.current = true; setUploading(true); setUploadError(null); onEditingChange(true);
    try {
      rememberUpload(attempt);
      const item = await uploadMedia(file, attempt.key);
      completeUpload(attempt.slot);
      setReceipt(item); setFile(null); setAttempt(null);
      if (inputRef.current) inputRef.current.value = '';
      await load();
    } catch (reason) {
      if (reason instanceof ApiError && (reason.code === 'MEDIA_UPLOAD_PENDING' || reason.code === 'MEDIA_IDEMPOTENCY_CONFLICT')) {
        rememberUpload({ ...attempt, block: reason.code });
        setAttempt({ ...attempt, block: reason.code });
      }
      setUploadError(reason);
    } finally { uploadRef.current = false; setUploading(false); onEditingChange(false); }
  }
  const t = lang === 'ar' ? { title: 'الوسائط', note: 'يمكن إرفاق ملفات READY فقط. الملفات PENDING تحتاج مراجعة يدوية.', file: 'صورة JPEG أو PNG أو WebP، بحد أقصى 3 MiB', upload: 'رفع الصورة', uploading: 'جارٍ الرفع…', loading: 'جارٍ تحميل الوسائط…', retry: 'إعادة تحميل القائمة', empty: 'لا توجد ملفات.', open: 'فتح الصورة', previous: 'السابق', next: 'التالي', page: 'الصفحة' } : { title: 'Managed media', note: 'Only READY files can be attached. PENDING files require manual reconciliation.', file: 'JPEG, PNG or WebP image, up to 3 MiB', upload: 'Upload image', uploading: 'Uploading…', loading: 'Loading media…', retry: 'Reload list', empty: 'No files.', open: 'Open image', previous: 'Previous', next: 'Next', page: 'Page' };
  const pages = paginationState(page, Math.min(10000, data?.pagination.totalPages ?? 0));
  return <section dir={lang === 'ar' ? 'rtl' : 'ltr'} className="space-y-4 text-start"><h1 id={titleId} className="text-2xl font-black">{t.title}</h1><p role="note" className="text-sm text-slate-600">{t.note}</p><form aria-labelledby={titleId} aria-describedby={uploadError ? errorId : undefined} aria-busy={uploading} onSubmit={submit} className="space-y-3 rounded-xl border bg-white p-4"><label className="block text-sm font-semibold">{t.file}<input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" disabled={uploading} onChange={(event) => selectFile(event.target.files?.[0] ?? null)} className="mt-2 block w-full" /></label><button disabled={!attempt || uploading || Boolean(attempt.block)} className="rounded bg-[#111318] px-4 py-2 font-bold text-white disabled:opacity-40">{uploading ? t.uploading : t.upload}</button>{file && !attempt && !uploadError && <p role="status">{lang === 'ar' ? 'جارٍ فحص الملف…' : 'Checking the file…'}</p>}{Boolean(uploadError) && <p id={errorId} role="alert" className="mt-2 text-rose-800">{uploadMessage(uploadError, lang)} {(uploadError instanceof ApiError || uploadError instanceof MediaValidationError) && uploadError.requestId && <bdi>{uploadError.requestId}</bdi>}</p>}
      {attempt?.block === 'MEDIA_UPLOAD_PENDING' && <button type="button" className="ms-2 underline" onClick={() => {
        const reconciled = { ...attempt, block: undefined };
        rememberUpload(reconciled); setAttempt(reconciled); setUploadError(null);
      }}>{lang === 'ar' ? 'تمت المراجعة اليدوية؛ إتاحة المحاولة بنفس المفتاح' : 'Manual reconciliation complete: enable same-key retry'}</button>}
      {receipt && <div className="mt-2 space-y-1">
        <p role="status">{lang === 'ar' ? 'تأكّد حفظ الصورة' : 'Image saved'} · <bdi>{receipt.id}</bdi></p>
        <div className="max-w-48"><SafeImage url={receipt.url} alt="" lang={lang} /></div>
        <p className="break-all text-xs"><bdi>{receipt.publicId}</bdi> · {receipt.mimeType} · {receipt.sizeBytes} B</p>
      </div>}</form>
    {!error && <button type="button" disabled={loading || uploading} onClick={() => void load()} className="rounded border px-2">{t.retry}</button>}
    {Boolean(error) && <p role="alert" className="rounded bg-rose-50 p-3 text-rose-800">{error instanceof ApiError && error.status === 403 ? (lang === 'ar' ? 'لا تملك صلاحية عرض الوسائط.' : 'Access to managed media was denied.') : (lang === 'ar' ? 'تعذّر تحميل الوسائط.' : 'Could not load managed media.')} {error instanceof ApiError && error.requestId && <span dir="ltr">({error.requestId})</span>} <button type="button" disabled={uploading} onClick={() => void load()} className="font-bold underline">{t.retry}</button></p>}
    {loading ? <p role="status">{t.loading}</p> : error || !data ? null : data.items.length ? <ul className="space-y-2">{data.items.map((item) => <li key={item.id} className="rounded-lg border bg-white p-3 text-sm"><div className="mb-2 max-w-48"><SafeImage key={`${item.id}:${item.url}`} url={item.url} alt="" lang={lang} /></div><p><b>{item.status}</b> · {item.mimeType} · {item.sizeBytes} B</p><p dir="ltr" className="break-all">{item.id}</p>{safeBannerUrl(item.url) && <a aria-label={`${t.open} (${item.id})`} href={safeBannerUrl(item.url)!} target="_blank" rel="noreferrer noopener" className="font-bold underline">{t.open}</a>}</li>)}</ul> : <p>{t.empty}</p>}
    {!error && !loading && data && pages.show && <div className="flex gap-3"><button type="button" disabled={!pages.canPrevious || uploading} onClick={() => { sequence.current++; setLoading(true); setPage(page - 1); }} className="rounded border px-3 py-1 disabled:opacity-40">{t.previous}</button><span>{t.page} {page}/{pages.lastPage}</span><button type="button" disabled={!pages.canNext || uploading} onClick={() => { sequence.current++; setLoading(true); setPage(page + 1); }} className="rounded border px-3 py-1 disabled:opacity-40">{t.next}</button></div>}
  </section>;
}
