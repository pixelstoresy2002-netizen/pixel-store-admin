import { ApiError, apiRequest } from './api.ts';
import type { Language, PublicOffer } from '../types/api.ts';

export class InvalidOffersResponse extends Error {}

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
function bilingual(value: unknown): boolean {
  return object(value) && typeof value.ar === 'string' && typeof value.en === 'string';
}
function validOffer(value: unknown): value is PublicOffer {
  if (!object(value) || !object(value.product)) return false;
  return typeof value.id === 'string' && bilingual(value.title) && bilingual(value.description) &&
    Number.isSafeInteger(value.priceUsdCents) && Number.isSafeInteger(value.basePriceUsdCents) && Number.isSafeInteger(value.savingsUsdCents) &&
    typeof value.startsAt === 'string' && Number.isFinite(Date.parse(value.startsAt)) &&
    typeof value.endsAt === 'string' && Number.isFinite(Date.parse(value.endsAt)) &&
    typeof value.product.id === 'string' && typeof value.product.slug === 'string' && typeof value.product.sku === 'string' && bilingual(value.product.name);
}

/** Missing or incomplete requested data is an error, not an empty feed. */
export function normalizePublicOffers(data: unknown): PublicOffer[] {
  if (!object(data) || !Array.isArray(data.offers) || !data.offers.every(validOffer)) throw new InvalidOffersResponse('Invalid public offers response');
  return data.offers;
}

export async function fetchPublicOffers(signal?: AbortSignal): Promise<PublicOffer[]> {
  const response = await apiRequest<unknown>('/api/content?section=offers', {}, signal);
  return normalizePublicOffers(response.data);
}

/** Formats safe integer cents using integer arithmetic, including signed values. */
export function formatPublicOfferUsd(cents: number, lang: Language): string {
  if (!Number.isSafeInteger(cents)) throw new InvalidOffersResponse('Invalid price');
  const amount = BigInt(cents); const absolute = amount < 0n ? -amount : amount;
  const locale = lang === 'ar' ? 'ar' : 'en-US';
  const whole = new Intl.NumberFormat(locale).format(absolute / 100n);
  const fraction = new Intl.NumberFormat(locale, { useGrouping: false, minimumIntegerDigits: 2 }).format(Number(absolute % 100n));
  return new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 }).formatToParts(cents < 0 ? -1 : 0)
    .map((part) => part.type === 'integer' ? whole : part.type === 'fraction' ? fraction : part.value).join('');
}

export function publicOffersError(error: unknown, lang: Language): string {
  const text = error instanceof InvalidOffersResponse
    ? (lang === 'ar' ? 'استجابة العروض غير مكتملة أو غير صالحة.' : 'The offers response is incomplete or invalid.')
    : (lang === 'ar' ? 'تعذّر تحميل العروض العامة.' : 'Could not load public offers.');
  return error instanceof ApiError && error.requestId ? `${text} ${lang === 'ar' ? 'معرّف الطلب' : 'Request ID'}: ${error.requestId}` : text;
}
