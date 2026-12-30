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
  ownerId?: string; onUploadBusy?: (busy: boolean) => void; protectedIds?: string[];
};

export default function GalleryEditor({ lang, value, onChange, originalImages = [], productGallery = false,
  creating, ownerId, onUploadBusy, protectedIds = [] }: Props) {
  const ar = lang === 'ar';
  const inputRef = useRef<HTMLInputElement>(null);
  const operation = useRef<AbortController | null>(null);
  const receipts = useRef(new Map<string, UploadedMedia>());
  const [progress, setProgress] = useState<{ file: string; number: number; total: number } | null>(null);
  const [failure, setFailure] = useState<{ reason: unknown; file: string } | null>(null);
  useEffect(() => () => operation.current?.abort(), []);
  const selected = (value ?? []).flatMap(row => row.mediaId ? [row.mediaId] : []);
  async function addFiles(files: File[]) {
    if (!files.length || !ownerId || !value || creating || operation.current) return;
    const controller = new AbortController();
    operation.current = controller;
    onUploadBusy?.(true);
    setFailure(null);
    const next = [...value];
    let fileName = '';
    setProgress({ file: '', number: 0, total: files.length });
    try {
      await uploadGalleryBatch(files, ownerId, galleryLimit - next.length, selected, receipts.current, controller.signal,
        (file, index) => { fileName = file.name; setProgress({ file: fileName, number: index + 1, total: files.length }); },
        media => {
          next.push({ key: crypto.randomUUID(), mediaId: media.id, previewUrl: media.url, altAr: null, altEn: null });
          onChange([...next]);
        });
    } catch (reason) {
      if (!controller.signal.aborted) setFailure({ reason, file: fileName });
    } finally {
      operation.current = null;
      if (!controller.signal.aborted) { setProgress(null); onUploadBusy?.(false); }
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
    {creating ? <p className="text-sm text-slate-600">{productGallery
      ? ar ? 'بعد إنشاء المنتج، افتحه لإضافة الصور.' : 'After creating the product, open it to add images.'
      : ar ? 'بعد إنشاء الخدمة، افتحها لإضافة الصور.' : 'After creating the service, open it to add images.'}</p>
    : !value ? <p role="status">{ar ? 'تعذّر تحميل الصور للتعديل.' : 'Images could not be loaded for editing.'}</p>
    : <>
      <ol className="space-y-2">{value.map((item, index) => {
        const preview = item.id ? originalImages.find(image => image.id === item.id)?.url : item.previewUrl;
        const inUse = Boolean(item.id && protectedIds.includes(item.id));
        const remove = inUse ? (ar ? 'غيّر صورة الخيار أولاً' : 'Change the option image first') :
          (ar ? 'إزالة الصورة ' : 'Remove image ') + (index + 1);
        return <li className="gallery-card" key={item.key}>
          <div className="gallery-thumbnail"><SafeImage key={preview} url={preview ?? null} alt={(ar ? item.altAr : item.altEn) ?? ''} lang={lang} /></div>
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              {productGallery && index === 0 && <span className="gallery-main">{ar ? 'الصورة الرئيسية' : 'Main image'}</span>}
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
          <button className="gallery-remove" type="button" title={remove} aria-label={remove} disabled={inUse}
            onClick={() => onChange(value.filter(row => row !== item))}><X size={16} aria-hidden="true" /></button>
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
        <p className="text-xs text-slate-600">{ar ? 'حتى ٥ صور. تُرفع الملفات عند اختيارها، وتُربط بالسجل عند الحفظ.' : 'Up to five images. Files upload when chosen and attach when you save.'}</p>
        {progress && <p role="status" className="text-sm">{progress.number
          ? (ar ? 'جارٍ رفع الصورة والتحقق منها ' : 'Uploading and checking image ') + progress.number + '/' + progress.total
          : ar ? 'جارٍ فحص الملفات…' : 'Checking files…'} <bdi>{progress.file}</bdi></p>}
        {failure && <p role="alert" className="text-sm text-rose-800"><bdi>{failure.file}</bdi> {uploadMessage(failure.reason, lang)}{' '}
          {(failure.reason instanceof ApiError || failure.reason instanceof MediaValidationError) && <bdi>{failure.reason.requestId}</bdi>}</p>}
      </div>}
      <ReadyMediaPicker lang={lang} selectedIds={selected} full={value.length >= galleryLimit}
        onSelect={media => { if (!operation.current && !selected.includes(media.id) && value.length < galleryLimit)
          onChange([...value, { key: crypto.randomUUID(), mediaId: media.id, previewUrl: media.url, altAr: null, altEn: null }]); }} />
    </>}
  </section>;
}
