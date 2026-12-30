'use client';

import { useEffect, useRef, useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import OrderControls from '@/components/OrderControls';
import ReadyMediaPicker from './ReadyMediaPicker';
import SafeImage from './SafeImage';
import { galleryLimit, type GalleryDraft } from '@/lib/gallery';
import { uploadGalleryBatch } from '@/lib/gallery-upload';
import { uploadMessage } from '@/lib/media-upload-message';
import { MediaValidationError, type UploadedMedia } from '@/lib/admin-media';
import { ApiError } from '@/lib/api';
import type { Language } from '@/types/api';

type Props = {
  lang: Language; value?: GalleryDraft[]; onChange: (value: GalleryDraft[]) => void;
  originalImages?: Array<{ id: string; url: string }>; productGallery?: boolean; creating?: boolean;
  ownerId?: string; onUploadBusy?: (busy: boolean) => void;
  usedImageKeys?: string[]; savedImageIds?: string[];
};

export default function GalleryEditor({ lang, value, onChange, originalImages = [], productGallery = false,
  creating, ownerId, onUploadBusy, usedImageKeys = [], savedImageIds = [] }: Props) {
  const ar = lang === 'ar';
  const inputRef = useRef<HTMLInputElement>(null);
  const operation = useRef<AbortController | null>(null);
  const receipts = useRef(new Map<string, UploadedMedia>());
  const [progress, setProgress] = useState<{ file: string; number: number; total: number } | null>(null);
  const [failure, setFailure] = useState<{ reason: unknown; file: string } | null>(null);
  const [review, setReview] = useState<string>();
  const [previews, setPreviews] = useState<{ key: string; file: File; url?: string }[]>([]);
  const createUnavailable = creating && !productGallery;
  useEffect(() => () => operation.current?.abort(), []);
  const selected = (value ?? []).flatMap(row => row.mediaId ? [row.mediaId] : []);
  const selectedUrls = (value ?? []).flatMap(row => {
    const url = row.id ? originalImages.find(image => image.id === row.id)?.url : row.previewUrl;
    return url ? [url] : [];
  });
  async function addFiles(files: File[]) {
    if (!files.length || !ownerId || !value || createUnavailable || operation.current) return;
    const controller = new AbortController();
    operation.current = controller;
    onUploadBusy?.(true);
    setFailure(null);
    const next = [...value];
    let fileName = files[0].name;
    let currentIndex = 0;
    const batch = files.length > galleryLimit - next.length ? [] : files.map(file => ({
      file, key: crypto.randomUUID(),
      url: ['image/jpeg', 'image/png', 'image/webp'].includes(file.type) && file.size <= 3 * 1024 * 1024
        ? URL.createObjectURL(file) : undefined,
    }));
    setPreviews(batch);
    setProgress({ file: '', number: 0, total: files.length });
    try {
      await uploadGalleryBatch(files, ownerId, galleryLimit - next.length, selected, receipts.current, controller.signal,
        (file, index) => { currentIndex = index; fileName = file.name; setProgress({ file: fileName, number: index + 1, total: files.length }); },
        media => {
          if (selectedUrls.includes(media.url) || next.some(row => row.previewUrl === media.url)) {
            throw new MediaValidationError('GALLERY_DUPLICATE');
          }
          next.push({ key: batch[currentIndex].key, mediaId: media.id, previewUrl: media.url, altAr: null, altEn: null });
          setPreviews(batch.slice(currentIndex + 1));
          onChange([...next]);
        });
    } catch (reason) {
      if (!controller.signal.aborted) setFailure({ reason, file: fileName });
    } finally {
      operation.current = null;
      batch.forEach(item => { if (item.url) URL.revokeObjectURL(item.url); });
      if (!controller.signal.aborted) { setPreviews([]); setProgress(null); onUploadBusy?.(false); }
    }
  }
  function move(index: number, direction: number) {
    if (!value || operation.current) return;
    const next = [...value];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  }
  const title = productGallery ? ar ? 'صور المنتج' : 'Product images' : ar ? 'صور الخدمة' : 'Service images';
  return <section className="gallery-editor space-y-3 rounded-xl border border-slate-200 p-4" aria-label={title}>
    <h3 className="font-bold">{title}</h3>
    {createUnavailable ? <p className="text-sm text-slate-600">{ar ? 'بعد إنشاء الخدمة، افتحها لإضافة الصور.' : 'After creating the service, open it to add images.'}</p>
    : !value ? <p role="status">{ar ? 'تعذّر تحميل الصور للتعديل.' : 'Images could not be loaded for editing.'}</p>
    : <>
      <p className="text-sm text-slate-600" role="status">{ar ? `${value.length.toLocaleString('ar')} من ٥ صور` : `${value.length} of 5 images`}
        {value.length >= galleryLimit && (ar ? ' · المعرض ممتلئ' : ' · Gallery full')}</p>
      <ol className="space-y-2">{value.map((item, index) => {
        const preview = item.id ? originalImages.find(image => image.id === item.id)?.url : item.previewUrl;
        const used = usedImageKeys.includes(item.key);
        const saved = !!item.id && savedImageIds.includes(item.id);
        const blocked = used || saved;
        const reason = used ? (ar ? 'الصورة مستخدمة في خيارات المنتج' : 'Image is used by a product option')
          : (ar ? 'احفظ تغيير الخيار وأعد فتح المنتج لإزالة الصورة' : 'Save the option change and reopen the product to remove this image');
        const remove = (ar ? 'إزالة الصورة ' : 'Remove image ') + (index + 1);
        const hint = 'image-use-' + item.key;
        return <li className="gallery-card" key={item.key}>
          <div className="gallery-thumbnail"><SafeImage key={preview} url={preview ?? null} alt={(ar ? item.altAr : item.altEn) ?? ''} lang={lang} /></div>
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              {productGallery && index === 0 && <span className="gallery-main">{ar ? 'الصورة الرئيسية' : 'Main image'}</span>}
              {item.mediaId && <span className="text-xs text-slate-600">{ar ? 'جاهزة' : 'Ready'}</span>}
              <OrderControls index={index} count={value.length} up={(ar ? 'نقل للأعلى ' : 'Move up ') + (index + 1)}
                down={(ar ? 'نقل للأسفل ' : 'Move down ') + (index + 1)} onMove={direction => move(index, direction)} />
            </div>
            <div className="grid gap-2 sm:grid-cols-2">{(['altAr', 'altEn'] as const).map(field => {
              const label = field === 'altAr' ? ar ? 'النص البديل بالعربية' : 'Arabic alt text' : ar ? 'النص البديل بالإنجليزية' : 'English alt text';
              return <label key={field} className="min-w-0 text-xs font-semibold">{label}
                <input aria-label={label + ' ' + (index + 1)} dir={field === 'altAr' ? 'rtl' : 'ltr'} maxLength={500} value={item[field] ?? ''}
                  onChange={event => onChange(value.map(row => row === item ? { ...row, [field]: event.target.value || null } : row))}
                  className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm font-normal" />
              </label>;
            })}</div>
          </div>
          <button className="gallery-remove" type="button" title={blocked ? undefined : remove} aria-label={remove} aria-describedby={blocked ? hint : undefined}
            aria-disabled={blocked || undefined} onFocus={() => blocked && setReview(item.key)} onBlur={() => setReview(undefined)}
            onMouseEnter={() => blocked && setReview(item.key)} onMouseLeave={() => setReview(undefined)}
            onKeyDown={event => { if (event.key === 'Escape') setReview(undefined); }}
            onClick={() => { if (blocked) setReview(item.key); else onChange(value.filter(row => row !== item)); }}><X size={16} aria-hidden="true" /></button>
          {blocked && <span id={hint} role="tooltip" className={review === item.key ? 'gallery-tooltip' : 'sr-only'}>{reason}</span>}
        </li>;
      })}</ol>
      {ownerId && <div className="space-y-2">
        <input ref={inputRef} type="file" multiple hidden accept="image/jpeg,image/png,image/webp" aria-label={ar ? 'ملفات الصور' : 'Image files'}
          disabled={Boolean(progress) || value.length >= galleryLimit} onChange={event => {
            const files = Array.from(event.currentTarget.files ?? []);
            event.currentTarget.value = '';
            void addFiles(files);
          }} />
        <button type="button" className="gallery-add" disabled={Boolean(progress) || value.length >= galleryLimit}
          onClick={() => inputRef.current?.click()}><ImagePlus size={18} aria-hidden="true" />{ar ? 'إضافة صور' : 'Add images'}</button>
        {progress && <p role="status" className="text-sm">{progress.number
          ? (ar ? 'جارٍ رفع الصورة والتحقق منها ' : 'Uploading and checking image ') + progress.number + '/' + progress.total
          : ar ? 'جارٍ فحص الملفات…' : 'Checking files…'} <bdi>{progress.file}</bdi></p>}
        {previews.length > 0 && <div className="flex flex-wrap gap-2">{previews.map(item => item.url &&
          <div key={item.key} className="gallery-thumbnail">
            {/* A temporary local file preview, revoked when the upload batch settles. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.url} alt={item.file.name} />
          </div>)}</div>}
        {failure && <p role="alert" className="text-sm text-rose-800"><bdi>{failure.file}</bdi> {uploadMessage(failure.reason, lang)}{' '}
          {(failure.reason instanceof ApiError || failure.reason instanceof MediaValidationError) && <bdi>{failure.reason.requestId}</bdi>}</p>}
      </div>}
      <ReadyMediaPicker lang={lang} selectedIds={selected} selectedUrls={selectedUrls} full={value.length >= galleryLimit}
        onSelect={media => { if (!operation.current && !selected.includes(media.id) && !(media.url && selectedUrls.includes(media.url)) && value.length < galleryLimit)
          onChange([...value, { key: crypto.randomUUID(), mediaId: media.id, previewUrl: media.url, altAr: null, altEn: null }]); }} />
    </>}
  </section>;
}
