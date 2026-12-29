import { managementPageSize } from './pagination.ts';
import { creationSlug } from './creation-slug.ts';
import { ApiError, apiRequest, queryString } from './api.ts';
import { isApiDateTime as offerTimestamp } from './api-date-time.ts';
import { verifyBackendMvp } from './backend-version.ts';
import type { Pagination } from '../types/api.ts';
import type { GalleryItem } from './gallery.ts';
import type { ServiceContentItem } from './service-content.ts';

export type ResourceKind = 'categories' | 'brands' | 'use-case-tags' | 'offers' | 'banners' | 'services';
type FieldType = 'text' | 'number' | 'boolean' | 'uuid' | 'uuid-list' | 'date' | 'banner-kind' | 'destination';
export type ResourceField = { key: string; ar: string; en: string; type?: FieldType; required?: boolean; createOnly?: boolean; nullable?: boolean; max?: number; maxNumber?: number };
export type ResourceRecord = Record<string, unknown> & { id: string; updatedAt: string };
export type ResourceList = { items: ResourceRecord[]; pagination: Pagination; asOf?: string };
const slug: ResourceField = { key: 'slug', ar: 'الرابط', en: 'Slug', required: true, max: 120 };
const arName: ResourceField = { key: 'nameAr', ar: 'الاسم بالعربية', en: 'Arabic name', required: true, max: 200 };
const enName: ResourceField = { key: 'nameEn', ar: 'الاسم بالإنجليزية', en: 'English name', required: true, max: 200 };
const active: ResourceField = { key: 'isActive', ar: 'فعّال', en: 'Active', type: 'boolean' };
const image: ResourceField = { key: 'mediaId', ar: 'الصورة الجاهزة', en: 'Ready image', type: 'uuid' };
const titleAr: ResourceField = { key: 'titleAr', ar: 'العنوان بالعربية', en: 'Arabic title', required: true, max: 200 };
const titleEn: ResourceField = { key: 'titleEn', ar: 'العنوان بالإنجليزية', en: 'English title', required: true, max: 200 };
export const resourceFields: Record<ResourceKind, ResourceField[]> = {
  categories: [slug, arName, enName, { key: 'parentId', ar: 'الفئة الأب', en: 'Parent category', type: 'uuid', nullable: true }, image, active],
  brands: [slug, { key: 'name', ar: 'اسم العلامة', en: 'Brand name', required: true, max: 200 }, active],
  'use-case-tags': [slug, arName, enName, { key: 'categoryIds', ar: 'الفئات المرتبطة', en: 'Associated categories', type: 'uuid-list' }, active],
  offers: [{ key: 'productId', ar: 'المنتج', en: 'Product', type: 'uuid', required: true, createOnly: true }, titleAr, titleEn, { key: 'descriptionAr', ar: 'الوصف بالعربية', en: 'Arabic description', nullable: true, max: 10000 }, { key: 'descriptionEn', ar: 'الوصف بالإنجليزية', en: 'English description', nullable: true, max: 10000 }, { key: 'priceUsdCents', ar: 'سعر العرض بالسنت الأمريكي', en: 'Offer price in USD cents', type: 'number', required: true, maxNumber: 100000000 }, { key: 'startsAt', ar: 'البداية', en: 'Starts at', type: 'date', required: true }, { key: 'endsAt', ar: 'النهاية', en: 'Ends at', type: 'date', required: true }, { key: 'isEnabled', ar: 'مفعّل', en: 'Enabled', type: 'boolean' }, { key: 'isExclusive', ar: 'حصري', en: 'Exclusive', type: 'boolean' }],
  banners: [{ key: 'kind', ar: 'النوع', en: 'Kind', type: 'banner-kind', required: true }, titleAr, titleEn, { ...image, required: true }, { key: 'subtitleAr', ar: 'النص الفرعي بالعربية', en: 'Arabic subtitle', nullable: true, max: 1000 }, { key: 'subtitleEn', ar: 'النص الفرعي بالإنجليزية', en: 'English subtitle', nullable: true, max: 1000 }, { key: 'destinationUrl', ar: 'الوجهة', en: 'Destination', type: 'destination', nullable: true }, { key: 'destinationLabelAr', ar: 'اسم الوجهة بالعربية', en: 'Arabic destination label', nullable: true, max: 100 }, { key: 'destinationLabelEn', ar: 'اسم الوجهة بالإنجليزية', en: 'English destination label', nullable: true, max: 100 }, active],
  services: [slug, arName, enName, { key: 'descriptionAr', ar: 'الوصف بالعربية', en: 'Arabic description', required: true, max: 10000 }, { key: 'descriptionEn', ar: 'الوصف بالإنجليزية', en: 'English description', required: true, max: 10000 }, { key: 'shortDescriptionAr', ar: 'الوصف المختصر بالعربية', en: 'Arabic short description', nullable: true, max: 1000 }, { key: 'shortDescriptionEn', ar: 'الوصف المختصر بالإنجليزية', en: 'English short description', nullable: true, max: 1000 }, active, { key: 'isFeatured', ar: 'مميز', en: 'Featured', type: 'boolean' }],
};
export function resourcePath(kind: ResourceKind): string { return ['categories', 'brands', 'use-case-tags'].includes(kind) ? `/api/admin/taxonomy/${kind}` : `/api/admin/${kind}`; }
function object(v: unknown): v is Record<string, unknown> { return v !== null && typeof v === 'object' && !Array.isArray(v); }
function text(v: unknown): v is string { return typeof v === 'string'; }
function nullableText(v: unknown): boolean { return v === null || text(v); }
function integer(v: unknown): boolean { return Number.isSafeInteger(v) && (v as number) >= 0; }
function timestamp(v: unknown): v is string { return text(v) && Number.isFinite(Date.parse(v)); }
function validRecord(kind: ResourceKind, item: unknown): item is ResourceRecord {
  if (!object(item) || !text(item.id) || !item.id || !timestamp(item.createdAt) || !timestamp(item.updatedAt) || !integer(item.sortOrder)) return false;
  if (kind === 'offers') return text(item.productId) && text(item.titleAr) && text(item.titleEn) && nullableText(item.descriptionAr) && nullableText(item.descriptionEn) && integer(item.priceUsdCents) && offerTimestamp(item.startsAt) && offerTimestamp(item.endsAt) && typeof item.isEnabled === 'boolean' && typeof item.isExclusive === 'boolean' && ['DISABLED', 'SCHEDULED', 'ACTIVE', 'EXPIRED'].includes(String(item.state));
  if (typeof item.isActive !== 'boolean') return false;
  if (kind === 'banners') return ['HERO', 'PROMO'].includes(String(item.kind)) && text(item.titleAr) && text(item.titleEn) && nullableText(item.subtitleAr) && nullableText(item.subtitleEn) && text(item.imageUrl) && text(item.imagePublicId) && nullableText(item.destinationUrl) && nullableText(item.destinationLabelAr) && nullableText(item.destinationLabelEn);
  if (!text(item.slug)) return false;
  if (kind === 'brands') return text(item.name) && object(item._count) && integer(item._count.products);
  if (!text(item.nameAr) || !text(item.nameEn)) return false;
  if (kind === 'categories') return nullableText(item.parentId) && object(item._count) && integer(item._count.products) && integer(item._count.children);
  if (kind === 'use-case-tags') return Array.isArray(item.categoryIds) && item.categoryIds.every(text) && object(item._count) && integer(item._count.products) && integer(item._count.categories);
  return text(item.descriptionAr) && text(item.descriptionEn) && nullableText(item.shortDescriptionAr) && nullableText(item.shortDescriptionEn) && Object.hasOwn(item, 'highlights') && Object.hasOwn(item, 'workflowSteps') && typeof item.isFeatured === 'boolean' && Array.isArray(item.images) && item.images.every((image: unknown) => object(image) && text(image.id) && text(image.url) && nullableText(image.altAr) && nullableText(image.altEn) && integer(image.sortOrder));
}
export class ResourceValidationError extends Error {}
export class ResourceMutationUncertain extends Error {
  readonly requestId?: string;
  constructor(message: string, requestId?: string) { super(message); this.requestId = requestId; }
}
export function normalizeResourceList(kind: ResourceKind, data: unknown): ResourceList {
  if (!object(data) || !Array.isArray(data.items) || !object(data.pagination) || (resourcePath(kind).includes('/taxonomy/') && data.kind !== kind)) throw new ResourceValidationError('Invalid list response');
  const p = data.pagination;
  if (![p.page, p.limit, p.total, p.totalPages].every(Number.isSafeInteger) || (p.page as number) < 1 || (p.page as number) > 10000 || (p.limit as number) < 1 || (p.limit as number) > 50 || (p.total as number) < 0 || (p.totalPages as number) < 0 || data.items.length > (p.limit as number)) throw new ResourceValidationError('Invalid pagination');
  if (!data.items.every((item: unknown) => validRecord(kind, item))) throw new ResourceValidationError('Invalid record');
  if (kind === 'offers') {
    if (!offerTimestamp(data.asOf)) throw new ResourceValidationError('Invalid offer snapshot time');
    return { items: data.items, pagination: p as Pagination, asOf: data.asOf };
  }
  return { items: data.items as ResourceRecord[], pagination: p as Pagination };
}
export function resourceDraft(kind: ResourceKind, item?: ResourceRecord): Record<string, string | boolean> {
  const draft = Object.fromEntries(resourceFields[kind].map((field) => {
    const value = item?.[field.key];
    return [field.key, field.type === 'boolean' ? value === true : Array.isArray(value) ? value.join(', ') : value == null ? '' : String(value)];
  }));
  if (!item && resourceFields[kind].includes(slug)) draft.__slugSeed = crypto.randomUUID();
  if (kind === 'categories' && item) draft.__clearMedia = false;
  return draft;
}
export function resourcePayload(kind: ResourceKind, draft: Record<string, string | boolean>, item?: ResourceRecord): Record<string, unknown> | null {
  const patch: Record<string, unknown> = item ? { id: item.id, expectedUpdatedAt: item.updatedAt } : {};
  const original = item ? resourceDraft(kind, item) : {};
  for (const field of resourceFields[kind]) {
    if (item && (field.createOnly || field.key === 'slug')) continue;
    const raw = field.key === 'slug' && !draft.slug
      ? creationSlug(String(draft.nameEn || draft.nameAr || draft.name || ''), String(draft.__slugSeed))
      : draft[field.key];
    if (item && raw === original[field.key]) continue;
    if (field.type === 'boolean') {
      patch[field.key] = raw === true;
      continue;
    }
    const value = String(raw ?? '').trim();
    if (!value) { if ((!item && field.required)) throw new ResourceValidationError(field.key); if (item && field.nullable) patch[field.key] = null; else if (item && field.type === 'uuid-list') patch[field.key] = []; else if (item && field.required && field.key !== 'mediaId') throw new ResourceValidationError(field.key); continue; }
    if (field.max && value.length > field.max) throw new ResourceValidationError(field.key);
    if (field.key === 'slug' && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)) throw new ResourceValidationError(field.key);
    if (field.type === 'number') { if (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value)) || Number(value) > (field.maxNumber ?? 10000)) throw new ResourceValidationError(field.key); patch[field.key] = Number(value); }
    else if (field.type === 'uuid' || field.type === 'uuid-list') { const ids = field.type === 'uuid' ? [value] : value.split(',').map((id) => id.trim()); if (ids.length > 100 || new Set(ids.map((id) => id.toLowerCase())).size !== ids.length || ids.some((id) => !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))) throw new ResourceValidationError(field.key); patch[field.key] = field.type === 'uuid' ? ids[0] : ids; }
    else if (field.type === 'date') { if (!offerTimestamp(value)) throw new ResourceValidationError(field.key); patch[field.key] = value; }
    else if (field.type === 'banner-kind') { if (!['HERO', 'PROMO'].includes(value)) throw new ResourceValidationError(field.key); patch[field.key] = value; }
    else if (field.type === 'destination') { if (!['/', '/catalog', '/offers', '/services', '/contact'].includes(value)) throw new ResourceValidationError(field.key); patch[field.key] = value; }
    else patch[field.key] = value;
  }
  if (kind === 'use-case-tags' && Array.isArray(patch.categoryIds) && Array.isArray(item?.categoryIds)) {
    const originalIds = new Set(item.categoryIds);
    if (originalIds.size === patch.categoryIds.length && patch.categoryIds.every((id) => originalIds.has(id))) delete patch.categoryIds;
  }
  if (kind === 'categories' && item && typeof patch.parentId === 'string' && patch.parentId.toLowerCase() === item.id.toLowerCase()) throw new ResourceValidationError('parentId');
  if (kind === 'categories' && item && draft.__clearMedia === true) {
    if (String(draft.mediaId ?? '').trim()) throw new ResourceValidationError('mediaId');
    patch.mediaId = null;
  }
  if (kind === 'offers' && Date.parse(String(draft.startsAt).trim()) >= Date.parse(String(draft.endsAt).trim())) throw new ResourceValidationError('endsAt');
  return item && Object.keys(patch).length === 2 ? null : patch;
}
export function resourceQuery(kind: ResourceKind, page: number, filters?: { q: string; status: string; bannerKind: string }, limit = managementPageSize): string {
  return queryString({ page, limit, q: kind === 'banners' ? undefined : filters?.q, state: kind === 'offers' ? filters?.status : undefined, active: kind !== 'offers' ? filters?.status : undefined, kind: kind === 'banners' ? filters?.bannerKind : undefined });
}
export async function fetchResource(kind: ResourceKind, page: number, signal?: AbortSignal, filters?: { q: string; status: string; bannerKind: string }, limit = managementPageSize): Promise<ResourceList> { return normalizeResourceList(kind, (await apiRequest<unknown>(`${resourcePath(kind)}?${resourceQuery(kind, page, filters, limit)}`, {}, signal)).data); }
export async function saveResource(kind: ResourceKind, draft: Record<string, string | boolean>, item?: ResourceRecord, gallery?: { items: GalleryItem[] }, content?: { highlights?: ServiceContentItem[]; workflowSteps?: ServiceContentItem[] }): Promise<void> {
  let payload = resourcePayload(kind, draft, item);
  if (gallery) {
    if (kind !== 'services' || !item) throw new ResourceValidationError('Gallery editing requires an existing service');
    payload = { ...(payload ?? { id: item.id, expectedUpdatedAt: item.updatedAt }), galleryConfiguration: gallery };
  }
  if (content && Object.keys(content).length) {
    if (kind !== 'services') throw new ResourceValidationError('Invalid service content');
    payload = { ...(payload ?? (item ? { id: item.id, expectedUpdatedAt: item.updatedAt } : {})), ...content };
  }
  if (!payload) return;
  if (!await verifyBackendMvp()) throw new ResourceValidationError('API version is not verified');
  try {
    const result = await apiRequest<unknown>(`${resourcePath(kind)}`, { method: item ? 'PATCH' : 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
    const saved = object(result.data) ? result.data.item : undefined;
    const contentResource = kind === 'offers' || kind === 'banners' || kind === 'services';
    if (!object(saved) || !text(saved.id) || !timestamp(saved.updatedAt) || (item && saved.id !== item.id) || (contentResource && !validRecord(kind, saved))) {
      throw new ResourceMutationUncertain('The save result could not be confirmed. Refresh the list before trying again.', result.requestId);
    }
  } catch (error) {
    if (error instanceof ResourceMutationUncertain) throw error;
    if (error instanceof ApiError && (error.status === 0 || error.status >= 500 || error.status < 400)) throw new ResourceMutationUncertain('The save result could not be confirmed. Refresh the list before trying again.', error.requestId);
    throw error;
  }
}
