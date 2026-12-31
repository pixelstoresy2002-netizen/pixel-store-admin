'use client';

import { useEffect, useRef, useState } from 'react';
import { ImageIcon } from 'lucide-react';
import { uploadGalleryBatch } from '@/lib/gallery-upload';
import { uploadMessage } from '@/lib/media-upload-message';
import type { UploadedMedia } from '@/lib/admin-media';
import type { ResourceRecord } from '@/lib/admin-resources';
import type { Language } from '@/types/api';
import { apiRequest } from '@/lib/api';
import ReadyMediaPicker from './ReadyMediaPicker';
import SafeImage from './SafeImage';

type ImageChange = { mediaId: string; __previewUrl: string; __clearMedia: boolean };
type CatalogImage = { id: string; imageUrl?: string | null; children?: CatalogImage[] };

// Some release projections omit both image fields, even for an imaged category.
// A public URL is a preview only. It is never used to construct a write payload.
function useCategoryPreview(item?: ResourceRecord) {
  const missing = !!item && item.imageUrl === undefined && item.imagePublicId === undefined;
  const id = missing ? item.id : undefined;
  const [publicImage, setPublicImage] = useState<{ url?: string | null }>();
  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    async function read() {
      let url: string | null | undefined;
      try {
        const { data } = await apiRequest<{ catalog?: { categories?: CatalogImage[] } }>(
          '/api/content?section=catalog', {}, controller.signal);
        const rows = data?.catalog?.categories;
        const match = Array.isArray(rows) ? rows.find(row => row?.id === id) ??
          rows.flatMap(row => Array.isArray(row?.children) ? row.children : []).find(row => row?.id === id) : undefined;
        if (match?.imageUrl === null || typeof match?.imageUrl === 'string') url = match.imageUrl;
      } catch { /* An unavailable public projection cannot establish an empty association. */ }
      if (!controller.signal.aborted) setPublicImage({ url });
    }
    void read();
    return () => controller.abort();
  }, [id]);
  return { url: missing ? publicImage?.url : item?.imageUrl,
    loading: missing && !publicImage, unknown: missing && publicImage?.url === undefined };
}

export default function CategoryImageField({ lang, item, draft, ownerId, disabled, onChange, onBusy }: {
  lang: Language; item?: ResourceRecord; draft: Record<string, string | boolean>; ownerId?: string; disabled: boolean;
  onChange: (change: ImageChange) => void; onBusy: (busy: boolean) => void;
}) {
  const ar = lang === 'ar';
  const original = { mediaId: String(item?.mediaId ?? ''), __previewUrl: '', __clearMedia: false };
  const source = useCategoryPreview(item);
  const saved = Boolean(item?.imagePublicId || source.url || original.mediaId);
  const preview = String(draft.__previewUrl || (!draft.__clearMedia && source.url) || '');
  const hasImage = Boolean(preview || (saved && !draft.__clearMedia));
  const changed = draft.__clearMedia || draft.mediaId !== original.mediaId;
  const input = useRef<HTMLInputElement>(null);
  const operation = useRef<AbortController | null>(null);
  const receipts = useRef(new Map<string, UploadedMedia>());
  const [error, setError] = useState<unknown>(null);
  const [uploading, setUploading] = useState(false);
  useEffect(() => () => operation.current?.abort(), []);

  function select(media: { id: string; publicId: string; url: string | null }) {
    setError(null);
    onChange(media.publicId === item?.imagePublicId || media.id === original.mediaId ? original :
      { mediaId: media.id, __previewUrl: media.url ?? '', __clearMedia: false });
  }
  async function upload(file?: File) {
    if (!file || !ownerId || disabled || operation.current) return;
    const controller = new AbortController();
    operation.current = controller;
    setError(null);
    setUploading(true);
    onBusy(true);
    try {
      await uploadGalleryBatch([file], ownerId, 1, [], receipts.current, controller.signal, () => {}, select);
    } catch (failure) {
      if (!controller.signal.aborted) setError(failure);
    } finally {
      operation.current = null;
      if (!controller.signal.aborted) { setUploading(false); onBusy(false); }
    }
  }
  return <fieldset disabled={disabled || uploading} className="use-section-divider">
    <legend>{ar ? 'صورة الفئة (اختياري)' : 'Category image (optional)'}</legend>
    <div className="category-image-field">
      {hasImage ? <div className="category-image-preview"><SafeImage key={preview} lang={lang} url={preview}
        alt={ar ? 'صورة الفئة المختارة' : 'Selected category image'} /></div> :
        <div className="category-image-empty"><ImageIcon size={22} aria-hidden="true" />{source.loading ? (ar ? 'جارٍ التحقق من الصورة…' : 'Checking saved image…') :
          source.unknown ? (ar ? 'تعذّر التحقق من الصورة المحفوظة.' : 'Saved image could not be verified.') :
          (ar ? 'لم يتم اختيار صورة' : 'No image selected')}</div>}
      <div className="category-image-actions">
        <input type="file" hidden ref={input} accept="image/jpeg,image/png,image/webp" aria-label={ar ? 'ملف صورة الفئة' : 'Category image file'}
          onChange={event => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ''; void upload(file); }} />
        {!hasImage && <button type="button" className="admin-action admin-action-secondary" disabled={!ownerId} onClick={() => input.current?.click()}>
          {ar ? 'رفع صورة' : 'Upload image'}
        </button>}
        <ReadyMediaPicker lang={lang} singleImageLabel={hasImage ? (ar ? 'تغيير الصورة' : 'Change image') : (ar ? 'اختيار من المكتبة' : 'Choose from library')}
          selectedIds={draft.mediaId ? [String(draft.mediaId)] : []} selectedUrls={preview ? [preview] : []}
          onUpload={ownerId && hasImage ? () => input.current?.click() : undefined} onSelect={select} />
        {hasImage && <button type="button" className="admin-action admin-action-secondary" onClick={() => {
          setError(null); onChange({ mediaId: '', __previewUrl: '', __clearMedia: saved });
        }}>{ar ? 'إزالة الصورة' : 'Remove image'}</button>}
        {saved && changed && <button type="button" className="admin-text-link" onClick={() => { setError(null); onChange(original); }}>
          {ar ? 'استعادة الصورة الأصلية' : 'Restore original image'}
        </button>}
      </div>
    </div>
    {uploading && <p role="status">{ar ? 'جارٍ رفع الصورة والتحقق منها…' : 'Uploading and checking the image…'}</p>}
    {Boolean(error) && <p role="alert" className="use-category-feedback">{uploadMessage(error, lang)}</p>}
  </fieldset>;
}
