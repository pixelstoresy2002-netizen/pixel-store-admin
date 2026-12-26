import { apiRequest } from './api.ts';
import { verifyBackendMvp } from './backend-version.ts';
import type { Pagination } from '../types/api.ts';

export type ManagedMedia = { id: string; publicId: string; url: string | null; mimeType: string; sizeBytes: number; status: 'PENDING' | 'READY'; createdAt: string; updatedAt: string };
export class MediaValidationError extends Error {}
function object(value: unknown): value is Record<string, unknown> { return value !== null && typeof value === 'object' && !Array.isArray(value); }
export function normalizeMedia(data: unknown): { items: ManagedMedia[]; pagination: Pagination } {
  if (!object(data) || !Array.isArray(data.items) || !object(data.pagination) || !data.items.every((item: unknown) => object(item) && typeof item.id === 'string' && typeof item.publicId === 'string' && (typeof item.url === 'string' || item.url === null) && typeof item.mimeType === 'string' && Number.isSafeInteger(item.sizeBytes) && (item.sizeBytes as number) >= 0 && (item.status === 'PENDING' || item.status === 'READY') && typeof item.createdAt === 'string' && typeof item.updatedAt === 'string')) throw new MediaValidationError('Invalid media response');
  const p = data.pagination;
  if (![p.page, p.limit, p.total, p.totalPages].every(Number.isSafeInteger) || (p.page as number) < 1 || (p.limit as number) < 1 || (p.limit as number) > 50 || (p.total as number) < 0 || (p.totalPages as number) < 0) throw new MediaValidationError('Invalid media pagination');
  return { items: data.items as ManagedMedia[], pagination: p as Pagination };
}
export async function fetchMedia(page: number, signal?: AbortSignal) { return normalizeMedia((await apiRequest<unknown>(`/api/admin/media?page=${page}&limit=20`, {}, signal)).data); }
export async function validateImage(file: File): Promise<void> {
  if (!file.size || file.size > 3 * 1024 * 1024 || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new MediaValidationError('Select a JPEG, PNG or WebP image up to 3 MiB.');
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const jpeg = bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const png = bytes.length >= 8 && [137, 80, 78, 71, 13, 10, 26, 10].every((value, index) => bytes[index] === value);
  const webp = bytes.length >= 12 && String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP';
  if (!(file.type === 'image/jpeg' && jpeg) && !(file.type === 'image/png' && png) && !(file.type === 'image/webp' && webp)) throw new MediaValidationError('The image signature does not match its type.');
}
export async function uploadMedia(file: File, key: string): Promise<void> {
  await validateImage(file);
  if (!await verifyBackendMvp()) throw new MediaValidationError('API version is not verified');
  const body = new FormData(); body.append('file', file);
  const response = await apiRequest<unknown>('/api/admin/media', { method: 'POST', headers: { 'Idempotency-Key': key }, body });
  if (!object(response.data) || !object(response.data.item) || typeof response.data.item.id !== 'string' || typeof response.data.item.publicId !== 'string' || typeof response.data.item.url !== 'string' || typeof response.data.item.mimeType !== 'string' || !Number.isSafeInteger(response.data.item.sizeBytes)) throw new MediaValidationError('Upload result is incomplete; retry only with the same idempotency key.');
}
