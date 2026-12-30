'use client';

import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { ApiError } from '@/lib/api';
import {
  completeUpload,
  fetchMedia,
  MediaValidationError,
  prepareUpload,
  rememberUpload,
  uploadMedia,
} from '@/lib/admin-media';

import { RecordLoader } from '@/components/RecordLoader';
import { EditorBack } from '@/components/EditorBack';
import { useDashboard } from '@/providers/dashboard';
import { useManagementRoute } from '@/hooks/use-management-route';
import { useUploadReceipt } from './UploadReceipt';
import { mediaCopy } from './copy';
import { uploadMessage } from '@/lib/media-upload-message';
const checkAccess = (signal: AbortSignal) => fetchMedia(1, signal);
export default function MediaUpload() {
  const route = useManagementRoute('/media');
  return (
    <>
      <EditorBack href={route.back} />
      <RecordLoader load={checkAccess}>{() => <UploadForm />}</RecordLoader>
    </>
  );
}
function UploadForm() {
  const { lang, ownerId, setDirty, setBusy: onEditingChange } = useDashboard();
  const receipt = useUploadReceipt();
  const route = useManagementRoute('/media');
  useEffect(
    () => () => {
      setDirty(false);
      onEditingChange(false);
    },
    [setDirty, onEditingChange],
  );
  const titleId = useId();
  const errorId = useId();
  const [file, setFile] = useState<File | null>(null);
  const [attempt, setAttempt] = useState<Awaited<ReturnType<typeof prepareUpload>> | null>(null);
  const [uploadError, setUploadError] = useState<unknown>(null);
  const selection = useRef(0);
  const [uploading, setUploading] = useState(false);
  const uploadRef = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  async function selectFile(next: File | null) {
    const selected = ++selection.current;
    setFile(next);
    setAttempt(null);
    setUploadError(null);
    setDirty(Boolean(next));
    if (!next) return;
    try {
      const upload = await prepareUpload(next, ownerId);
      if (selected !== selection.current) return;
      setAttempt(upload);
      setUploadError(upload.block ?? null);
    } catch (reason) {
      if (selected === selection.current) setUploadError(reason);
    }
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!file || !attempt || uploadRef.current || Boolean(attempt.block)) return;
    uploadRef.current = true;
    setUploading(true);
    setUploadError(null);
    onEditingChange(true);
    try {
      rememberUpload(attempt);
      const item = await uploadMedia(file, attempt.key);
      completeUpload(attempt.slot);
      setDirty(false);
      setFile(null);
      setAttempt(null);
      if (inputRef.current) inputRef.current.value = '';
      receipt.setItem(item);
      route.finish();
    } catch (reason) {
      if (
        reason instanceof ApiError &&
        (reason.code === 'MEDIA_UPLOAD_PENDING' || reason.code === 'MEDIA_IDEMPOTENCY_CONFLICT')
      ) {
        rememberUpload({ ...attempt, block: reason.code });
        setAttempt({ ...attempt, block: reason.code });
      }
      setUploadError(reason);
      uploadRef.current = false;
      setUploading(false);
      onEditingChange(false);
    }
  }
  const t = mediaCopy(lang);
  return (
    <section dir={lang === 'ar' ? 'rtl' : 'ltr'} className="space-y-4 text-start">
      <h1 id={titleId} className="text-2xl font-black">
        {t.upload}
      </h1>
      <p role="note" className="text-sm text-slate-600">
        {t.note}
      </p>
      <form
        aria-labelledby={titleId}
        aria-describedby={uploadError ? errorId : undefined}
        aria-busy={uploading}
        onSubmit={submit}
        className="space-y-3 rounded-xl border bg-white p-4"
      >
        <label className="block text-sm font-semibold">
          {t.file}
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={uploading}
            onChange={(event) => selectFile(event.target.files?.[0] ?? null)}
            className="mt-2 block w-full"
          />
        </label>
        <button
          disabled={!attempt || uploading || Boolean(attempt.block)}
          className="rounded bg-[#111318] px-4 py-2 font-bold text-white disabled:opacity-40"
        >
          {uploading ? t.uploading : t.upload}
        </button>
        {file && !attempt && !uploadError && (
          <p role="status">{lang === 'ar' ? 'جارٍ فحص الملف…' : 'Checking the file…'}</p>
        )}
        {Boolean(uploadError) && (
          <p id={errorId} role="alert" className="mt-2 text-rose-800">
            {uploadMessage(uploadError, lang)}{' '}
            {(uploadError instanceof ApiError || uploadError instanceof MediaValidationError) &&
              uploadError.requestId && <bdi>{uploadError.requestId}</bdi>}
          </p>
        )}
        {attempt?.block === 'MEDIA_UPLOAD_PENDING' && (
          <button
            type="button"
            className="ms-2 underline"
            onClick={() => {
              const reconciled = { ...attempt, block: undefined };
              rememberUpload(reconciled);
              setAttempt(reconciled);
              setUploadError(null);
            }}
          >
            {lang === 'ar'
              ? 'تمت المراجعة اليدوية؛ إتاحة المحاولة بنفس المفتاح'
              : 'Manual reconciliation complete: enable same-key retry'}
          </button>
        )}
        <button type="button" disabled={uploading} onClick={route.finish} className="ms-2 underline">
          {lang === 'ar' ? 'إلغاء' : 'Cancel'}
        </button>
      </form>
    </section>
  );
}
