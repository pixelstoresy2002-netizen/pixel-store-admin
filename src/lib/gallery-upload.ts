import { ApiError } from './api.ts';
import { completeUpload, fetchMedia, MediaValidationError, prepareUpload, rememberUpload, uploadMedia, type UploadedMedia } from './admin-media.ts';
import { recordId } from './admin-routing.ts';
import { safeBannerUrl } from './public-banners.ts';
import { selectorPageSize } from './pagination.ts';

// The upload receipt has no status. Only the protected library can confirm READY.
async function verifyReady(receipt: UploadedMedia, signal: AbortSignal) {
  for (let page = 1; page <= 10000; page++) {
    const data = await fetchMedia(page, signal, selectorPageSize);
    if (data.pagination.page !== page) break;
    const row = data.items.find(item => item.id === receipt.id);
    if (row) {
      if (row.status === 'PENDING') throw new MediaValidationError('MEDIA_UPLOAD_PENDING');
      if (row.publicId === receipt.publicId && row.mimeType === receipt.mimeType &&
          row.sizeBytes === receipt.sizeBytes && row.url && safeBannerUrl(row.url)) return { ...receipt, url: row.url };
      break;
    }
    if (page >= data.pagination.totalPages) break;
  }
  throw new MediaValidationError('GALLERY_UNVERIFIED');
}

export async function uploadGalleryBatch(files: File[], ownerId: string, remaining: number, selected: string[],
  receipts: Map<string, UploadedMedia>, signal: AbortSignal,
  onProgress: (file: File, index: number) => void, onReady: (item: UploadedMedia) => void) {
  if (files.length > remaining) throw new MediaValidationError('GALLERY_FULL');
  const slots = new Set<string>();
  const attached = new Set(selected);
  const prepared = [];
  // Validate the entire selection before the first upload.
  for (const file of files) {
    signal.throwIfAborted();
    const attempt = await prepareUpload(file, ownerId);
    if (attempt.block) throw new MediaValidationError(attempt.block);
    if (slots.has(attempt.slot) || selected.includes(receipts.get(attempt.slot)?.id ?? '')) throw new MediaValidationError('GALLERY_DUPLICATE');
    slots.add(attempt.slot);
    prepared.push({ file, attempt });
  }
  for (const [index, { file, attempt }] of prepared.entries()) {
    signal.throwIfAborted();
    onProgress(file, index);
    try {
      let receipt = receipts.get(attempt.slot);
      if (!receipt) {
        rememberUpload(attempt);
        receipt = await uploadMedia(file, attempt.key);
        if (!recordId.test(receipt.id)) throw new MediaValidationError('GALLERY_UNVERIFIED');
        receipts.set(attempt.slot, receipt);
      }
      const media = await verifyReady(receipt, signal);
      signal.throwIfAborted();
      if (attached.has(media.id)) throw new MediaValidationError('GALLERY_DUPLICATE');
      attached.add(media.id);
      onReady(media);
      completeUpload(attempt.slot);
    } catch (error) {
      const code = error instanceof ApiError ? error.code : error instanceof MediaValidationError ? error.message : '';
      if (code === 'MEDIA_UPLOAD_PENDING' || code === 'MEDIA_IDEMPOTENCY_CONFLICT') rememberUpload({ ...attempt, block: code });
      throw error;
    }
  }
}
