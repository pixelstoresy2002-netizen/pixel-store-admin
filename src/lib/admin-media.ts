import { managementPageSize } from './pagination.ts';
import { apiBaseUrl, apiRequest } from './api.ts';
import { verifyBackendMvp } from './backend-version.ts';
import type { Pagination } from '../types/api.ts';

export type ManagedMedia = { id: string; publicId: string; url: string | null; mimeType: string; sizeBytes: number; status: 'PENDING' | 'READY'; createdAt: string; updatedAt: string };
export type UploadedMedia = Pick<ManagedMedia, 'id' | 'publicId' | 'mimeType' | 'sizeBytes'> & { url: string };
export class MediaValidationError extends Error {
  readonly requestId?: string;
  constructor(message: string, requestId?: string) { super(message); this.requestId = requestId; }
}
function object(value: unknown): value is Record<string, unknown> { return value !== null && typeof value === 'object' && !Array.isArray(value); }
export function normalizeMedia(data: unknown): { items: ManagedMedia[]; pagination: Pagination } {
  if (!object(data) || !Array.isArray(data.items) || !object(data.pagination) || !data.items.every((item: unknown) => object(item) && typeof item.id === 'string' && !!item.id && typeof item.publicId === 'string' && !!item.publicId && (typeof item.url === 'string' || item.url === null) && typeof item.mimeType === 'string' && Number.isSafeInteger(item.sizeBytes) && (item.sizeBytes as number) >= 0 && (item.status === 'PENDING' || item.status === 'READY') && typeof item.createdAt === 'string' && Number.isFinite(Date.parse(item.createdAt)) && typeof item.updatedAt === 'string' && Number.isFinite(Date.parse(item.updatedAt)))) throw new MediaValidationError('Invalid media response');
  const p = data.pagination;
  if (![p.page, p.limit, p.total, p.totalPages].every(Number.isSafeInteger) || (p.page as number) < 1 || (p.page as number) > 10000 || data.items.length > (p.limit as number) || (p.limit as number) < 1 || (p.limit as number) > 50 || (p.total as number) < 0 || (p.totalPages as number) < 0) throw new MediaValidationError('Invalid media pagination');
  return { items: data.items as ManagedMedia[], pagination: p as Pagination };
}
export async function fetchMedia(page: number, signal?: AbortSignal, limit = managementPageSize) {
  if (!Number.isInteger(page) || page < 1 || page > 10000) throw new MediaValidationError('Invalid media pagination');
  return normalizeMedia((await apiRequest<unknown>(`/api/admin/media?page=${page}&limit=${limit}`, {}, signal)).data);
}
export async function validateImage(file: File): Promise<void> {
  if (!file.size || file.size > 3 * 1024 * 1024 || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new MediaValidationError('Select a JPEG, PNG or WebP image up to 3 MiB.');
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const jpeg = bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const png = bytes.length >= 8 && [137, 80, 78, 71, 13, 10, 26, 10].every((value, index) => bytes[index] === value);
  const webp = bytes.length >= 12 && String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP';
  if (!(file.type === 'image/jpeg' && jpeg) && !(file.type === 'image/png' && png) && !(file.type === 'image/webp' && webp)) throw new MediaValidationError('The image signature does not match its type.');
}
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type UploadBlock = 'MEDIA_UPLOAD_PENDING' | 'MEDIA_IDEMPOTENCY_CONFLICT';
type UploadAttempt = { slot: string; key: string; block?: UploadBlock };
const attempts = new Map<string, UploadAttempt>();
export function rememberUpload(attempt: UploadAttempt) {
  attempts.set(attempt.slot, attempt);
  try { window.sessionStorage.setItem(attempt.slot, JSON.stringify({ key: attempt.key, block: attempt.block })); }
  catch { /* The in-memory attempt survives navigation within this app. */ }
}

// Scope unresolved retries to the API, Admin and exact file content.
export async function prepareUpload(file: File, ownerId: string): Promise<UploadAttempt> {
  await validateImage(file);
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  const fingerprint = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
  const slot = JSON.stringify(['pixel-media-upload', apiBaseUrl, ownerId, file.type, fingerprint]);
  const current = attempts.get(slot);
  if (current) return current;
  let saved: unknown;
  try { saved = JSON.parse(window.sessionStorage.getItem(slot) ?? 'null'); } catch { /* Use memory if storage is unavailable. */ }
  if (object(saved) && typeof saved.key === 'string' && uuid.test(saved.key)) {
    const block = saved.block === 'MEDIA_UPLOAD_PENDING' || saved.block === 'MEDIA_IDEMPOTENCY_CONFLICT' ? saved.block : undefined;
    return { slot, key: saved.key, block };
  }
  return { slot, key: crypto.randomUUID() };
}

export function completeUpload(slot: string) {
  attempts.delete(slot);
  try { window.sessionStorage.removeItem(slot); } catch { /* Storage may be unavailable. */ }
}

export async function uploadMedia(file: File, key: string): Promise<UploadedMedia> {
  await validateImage(file);
  if (!uuid.test(key)) throw new MediaValidationError('Invalid upload key');
  if (!await verifyBackendMvp()) throw new MediaValidationError('API version is not verified');
  const body = new FormData(); body.append('file', file);
  const response = await apiRequest<unknown>('/api/admin/media', { method: 'POST', headers: { 'Idempotency-Key': key }, body });
  const item = object(response.data) ? response.data.item : null;
  if (!object(item) || typeof item.id !== 'string' || !item.id || typeof item.publicId !== 'string' || !item.publicId ||
      typeof item.url !== 'string' || !item.url || typeof item.mimeType !== 'string' ||
      typeof item.sizeBytes !== 'number' || !Number.isSafeInteger(item.sizeBytes) || item.sizeBytes <= 0) {
    throw new MediaValidationError('Upload result is incomplete; retry with the same file and key.', response.requestId);
  }
  return { id: item.id, publicId: item.publicId, url: item.url, mimeType: item.mimeType, sizeBytes: item.sizeBytes };
}
