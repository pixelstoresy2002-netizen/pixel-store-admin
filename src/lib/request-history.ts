import type { AdminCustomerRequest, Language } from '../types/api.ts';
import { queryString } from './api.ts';

type HistoricalFields = Partial<Pick<AdminCustomerRequest,
  'productName' | 'variant' | 'usdPriceCentsSnapshot' | 'usdRateSnapshot' | 'sypPriceSnapshot'>>;

const locale = (lang: Language) => lang === 'ar' ? 'ar' : 'en-US';

/** Format integer cents without converting the amount to floating point. */
export function formatHistoricalUsd(cents: number | null | undefined, lang: Language): string | null {
  if (cents == null || !Number.isSafeInteger(cents) || cents < 0) return null;
  const amount = BigInt(cents);
  const whole = new Intl.NumberFormat(locale(lang)).format(amount / 100n);
  const fraction = new Intl.NumberFormat(locale(lang), { useGrouping: false, minimumIntegerDigits: 2 }).format(Number(amount % 100n));
  return new Intl.NumberFormat(locale(lang), { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 })
    .formatToParts(0)
    .map((part) => part.type === 'integer' ? whole : part.type === 'fraction' ? fraction : part.value)
    .join('');
}

/** The API serializes its bigint SYP snapshot as a decimal string. */
export function formatHistoricalSyp(value: string | null | undefined, lang: Language): string | null {
  if (typeof value !== 'string' || !value) return null;
  return /^-?\d+$/.test(value) ? new Intl.NumberFormat(locale(lang)).format(BigInt(value)) : value;
}

export function formatHistoricalRate(rate: number | null | undefined, lang: Language): string | null {
  return rate != null && Number.isSafeInteger(rate) && rate >= 0
    ? new Intl.NumberFormat(locale(lang)).format(rate)
    : null;
}

export function requestHistoryView(request: HistoricalFields, lang: Language) {
  const preferredName = request.productName?.[lang];
  const otherName = request.productName?.ar;
  return {
    productName: preferredName || otherName || null,
    variant: request.variant ?? null,
    usdPrice: formatHistoricalUsd(request.usdPriceCentsSnapshot, lang),
    sypPrice: formatHistoricalSyp(request.sypPriceSnapshot, lang),
    exchangeRate: formatHistoricalRate(request.usdRateSnapshot, lang),
  };
}

export function buildRequestUpdatePayload(
  request: Pick<AdminCustomerRequest, 'id' | 'updatedAt'>,
  patch: Partial<Pick<AdminCustomerRequest, 'status' | 'adminNotes'>>,
) {
  return { id: request.id, expectedUpdatedAt: request.updatedAt, ...patch };
}

export function requestListQuery(page: number, search: string, status: AdminCustomerRequest['status'] | ''): string {
  return queryString({ page, limit: 20, q: search.trim() || undefined, status: status || undefined });
}

export function hasRequestFilters(search: string, status: AdminCustomerRequest['status'] | ''): boolean {
  return search !== '' || status !== '';
}

export function requestDraftPayload(request: AdminCustomerRequest, status: AdminCustomerRequest['status'], notes: string) {
  if (notes.length > 2000) throw new Error('NOTES_TOO_LONG');
  const patch: Partial<Pick<AdminCustomerRequest, 'status' | 'adminNotes'>> = {};
  if (status !== request.status) patch.status = status;
  if (notes !== (request.adminNotes ?? '')) patch.adminNotes = notes === '' ? null : notes;
  return Object.keys(patch).length ? buildRequestUpdatePayload(request, patch) : null;
}
