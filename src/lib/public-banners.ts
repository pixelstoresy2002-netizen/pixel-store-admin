import { ApiError, apiRequest } from './api.ts';
import type { Bilingual, Language, PublicBanner } from '../types/api.ts';

export class InvalidBannersResponse extends Error {}
function object(value: unknown): value is Record<string, unknown> { return value !== null && typeof value === 'object' && !Array.isArray(value); }
function bilingual(value: unknown): value is Bilingual { return object(value) && typeof value.ar === 'string' && typeof value.en === 'string'; }
function validBanner(value: unknown): value is PublicBanner {
  return object(value) && typeof value.id === 'string' && (value.kind === 'HERO' || value.kind === 'PROMO') &&
    bilingual(value.title) && bilingual(value.subtitle) && typeof value.imageUrl === 'string' &&
    (typeof value.destinationUrl === 'string' || value.destinationUrl === null) && bilingual(value.destinationLabel);
}

export function normalizePublicBanners(data: unknown): PublicBanner[] {
  if (!object(data) || !object(data.homepage) || !Array.isArray(data.homepage.featuredProducts) || !Array.isArray(data.homepage.banners) || !data.homepage.banners.every(validBanner)) throw new InvalidBannersResponse('Invalid public banners response');
  return data.homepage.banners;
}
export async function fetchPublicBanners(signal?: AbortSignal): Promise<PublicBanner[]> {
  const response = await apiRequest<unknown>('/api/content?section=homepage', {}, signal);
  return normalizePublicBanners(response.data);
}
export function bannerText(value: Bilingual, lang: Language): string | null { return value[lang] || null; }
/** Only absolute HTTPS URLs without embedded credentials can be opened or loaded. */
export function safeBannerUrl(value: string | null): string | null {
  if (!value || value.trim() !== value) return null;
  try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password ? url.href : null; } catch { return null; }
}
export function publicBannersError(error: unknown, lang: Language): string {
  const message = error instanceof InvalidBannersResponse ? (lang === 'ar' ? 'استجابة البانرات غير مكتملة أو غير صالحة.' : 'The banners response is incomplete or invalid.') : (lang === 'ar' ? 'تعذّر تحميل البانرات العامة.' : 'Could not load public banners.');
  return error instanceof ApiError && error.requestId ? `${message} ${lang === 'ar' ? 'معرّف الطلب' : 'Request ID'}: ${error.requestId}` : message;
}
