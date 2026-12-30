import { managementPageSize } from './pagination.ts';
import type { AdminCustomerRequest, Language, Pagination } from '../types/api.ts';
import { isApiDateTime } from './api-date-time.ts';
import { queryString } from './api.ts';

type HistoricalFields = Partial<Pick<AdminCustomerRequest,
  'productName' | 'variant' | 'usdPriceCentsSnapshot' | 'usdRateSnapshot' | 'sypPriceSnapshot'>>;

const locale = (lang: Language) => lang === 'ar' ? 'ar' : 'en-US';

export const requestStatuses = ['NEW', 'CONTACTED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'] as const;
function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function nullableString(value: unknown) { return value === null || typeof value === 'string'; }
function validRequest(item: unknown): item is AdminCustomerRequest {
  if (!record(item)) return false;
  const { productName, variant } = item;
  return typeof item.id === 'string' && item.id.length > 0 &&
    typeof item.customerName === 'string' && typeof item.customerPhone === 'string' &&
    nullableString(item.note) && nullableString(item.adminNotes) && nullableString(item.productId) &&
    record(productName) && typeof productName.ar === 'string' && typeof productName.en === 'string' && typeof item.productSku === 'string' &&
    (variant === null || (record(variant) && typeof variant.id === 'string' && typeof variant.axisName === 'string' && typeof variant.value === 'string')) &&
    Number.isSafeInteger(item.usdPriceCentsSnapshot) && Number.isSafeInteger(item.usdRateSnapshot) &&
    typeof item.sypPriceSnapshot === 'string' && /^-?\d+$/.test(item.sypPriceSnapshot) &&
    requestStatuses.some((status) => status === item.status) && isApiDateTime(item.createdAt) && isApiDateTime(item.updatedAt);
}

export function normalizeRequestList(data: unknown): { items: AdminCustomerRequest[]; pagination: Pagination } {
  if (!record(data) || !Array.isArray(data.items) || !data.items.every(validRequest) || !record(data.pagination)) throw new Error('INVALID_REQUEST_LIST');
  const { page, limit, total, totalPages } = data.pagination;
  if (![page, limit, total, totalPages].every(Number.isSafeInteger) ||
      typeof page !== 'number' || page < 1 || page > 10000 || typeof limit !== 'number' || limit < 1 || limit > 50 ||
      typeof total !== 'number' || total < 0 || typeof totalPages !== 'number' || totalPages < 0 || data.items.length > limit) throw new Error('INVALID_REQUEST_LIST');
  return { items: data.items, pagination: { page, limit, total, totalPages } };
}

export function matchesSavedRequest(data: unknown, id: string): boolean {
  return record(data) && validRequest(data.item) && data.item.id === id;
}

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
  return queryString({ page, limit: managementPageSize, q: search.trim() || undefined, status: status || undefined });
}

export function hasRequestFilters(search: string, status: AdminCustomerRequest['status'] | ''): boolean {
  return search.trim() !== '' || status !== '';
}

export function requestDraftPayload(request: AdminCustomerRequest, status: AdminCustomerRequest['status'], notes: string) {
  if (notes.length > 2000) throw new Error('NOTES_TOO_LONG');
  const patch: Partial<Pick<AdminCustomerRequest, 'status' | 'adminNotes'>> = {};
  if (status !== request.status) patch.status = status;
  if (notes !== (request.adminNotes ?? '')) patch.adminNotes = notes === '' ? null : notes;
  return Object.keys(patch).length ? buildRequestUpdatePayload(request, patch) : null;
}
