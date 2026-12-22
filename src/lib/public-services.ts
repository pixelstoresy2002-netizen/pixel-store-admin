import { ApiError, apiRequest } from './api.ts';
import type { Bilingual, Language, PublicService } from '../types/api.ts';

export class InvalidServicesResponse extends Error {}
function object(value: unknown): value is Record<string, unknown> { return value !== null && typeof value === 'object' && !Array.isArray(value); }
function bilingual(value: unknown): value is Bilingual { return object(value) && typeof value.ar === 'string' && typeof value.en === 'string'; }
function validService(value: unknown): value is PublicService {
  if (!object(value)) return false;
  return typeof value.id === 'string' && typeof value.slug === 'string' && bilingual(value.name) &&
    bilingual(value.shortDescription) && bilingual(value.description) && Object.hasOwn(value, 'highlights') &&
    Object.hasOwn(value, 'workflowSteps') && typeof value.isFeatured === 'boolean' && Array.isArray(value.images) &&
    value.images.every((image: unknown) => object(image) && typeof image.url === 'string' && bilingual(image.alt) && Number.isInteger(image.sortOrder));
}
export function normalizeServiceList(data: unknown): PublicService[] {
  if (!object(data) || !Array.isArray(data.services) || !data.services.every(validService)) throw new InvalidServicesResponse('Invalid public services response');
  return data.services;
}
export function normalizeServiceDetail(data: unknown): PublicService {
  if (!object(data) || !validService(data.item)) throw new InvalidServicesResponse('Invalid public service response');
  return { ...data.item, images: data.item.images.slice(0, 5) };
}
export async function fetchPublicServices(signal?: AbortSignal): Promise<PublicService[]> {
  const response = await apiRequest<unknown>('/api/content?section=services', {}, signal);
  return normalizeServiceList(response.data);
}
export async function fetchPublicService(slug: string, signal?: AbortSignal): Promise<PublicService> {
  if (slug.length > 120 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new InvalidServicesResponse('Invalid service slug');
  const response = await apiRequest<unknown>(`/api/services/${encodeURIComponent(slug)}`, {}, signal);
  return normalizeServiceDetail(response.data);
}
export function serviceText(value: Bilingual, lang: Language): string | null { return value[lang] || null; }
export function publicServicesError(error: unknown, lang: Language): string {
  const message = error instanceof InvalidServicesResponse ? (lang === 'ar' ? 'استجابة الخدمات غير مكتملة أو غير صالحة.' : 'The service response is incomplete or invalid.') : error instanceof ApiError && error.status === 404 ? (lang === 'ar' ? 'الخدمة غير متاحة حالياً.' : 'This service is currently unavailable.') : (lang === 'ar' ? 'تعذّر تحميل الخدمات العامة.' : 'Could not load public services.');
  return error instanceof ApiError && error.requestId ? `${message} ${lang === 'ar' ? 'معرّف الطلب' : 'Request ID'}: ${error.requestId}` : message;
}
