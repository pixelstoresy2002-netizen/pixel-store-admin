import type { AdminProduct, StockStatus } from '../types/api.ts';

const MAX_CENTS = 100_000_000n;
const SKU = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const normalizeValue = (value: string) => value.trim().replace(/\s+/gu, ' ').toLocaleLowerCase('en-US');
const normalizeAttribute = (value: string) => normalizeValue(value);

export class ProductEditorError extends Error {}

export const VARIANT_CREATION_UNAVAILABLE = 'Creating a new product with variants is unavailable. The API creates products visible by default and cannot create a hidden variant product in one request. Create a simple product, or edit an existing hidden product.';

export function parseUsdCents(input: string): number {
  const value = input.trim();
  if (!/^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/.test(value)) throw new ProductEditorError('Enter a USD amount with at most two decimal places.');
  const [whole, fraction = ''] = value.split('.');
  const cents = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0') || '0');
  if (cents > MAX_CENTS) throw new ProductEditorError('USD amount must be at most 1,000,000.00.');
  return Number(cents);
}

export function formatUsdCents(cents: number): string {
  if (!Number.isSafeInteger(cents) || cents < 0 || cents > Number(MAX_CENTS)) throw new ProductEditorError('Invalid stored USD cents.');
  return `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, '0')}`;
}

export type VariantDraft = {
  key: string; id?: string; value: string; priceUsd: string; stockStatus: StockStatus;
  imageId: string; isActive: boolean;
};
export type AttributeDraft = {
  key: string; id?: string; definitionId?: string; valueId?: string;
  nameAr: string; nameEn: string; valueAr: string; valueEn: string;
};
export type ProductDraft = {
  sku: string; slug: string; nameAr: string; nameEn: string; descriptionAr: string; descriptionEn: string;
  clearNameEn: boolean; clearDescriptionEn: boolean;
  priceUsd: string; categoryId: string; brandId: string; condition: 'NEW' | 'USED';
  stockStatus: StockStatus; isActive: boolean; variantsEnabled: boolean; axisName: string;
  variants: VariantDraft[];
  attributes: AttributeDraft[];
};

export type ProductCreatePayload = {
  slug: string; nameAr: string; priceUsdCents: number; categoryId: string; brandId: string;
  sku?: string; nameEn?: string; descriptionAr?: string; descriptionEn?: string;
};
export type VariantValuePayload = { id?: string; value: string; priceUsdCents: number; stockStatus: StockStatus; imageId?: string | null; sortOrder: number; isActive: boolean };
export type VariantConfigurationPayload =
  | { enabled: true; axisName: string; variants: VariantValuePayload[] }
  | { enabled: false; variants: VariantValuePayload[] };
export type AttributeValuePayload = { id?: string; nameAr: string; nameEn?: string; valueAr: string; valueEn?: string; sortOrder: number };
export type AttributeConfigurationPayload = { items: AttributeValuePayload[] };
export type ProductPatchPayload = {
  id: string; expectedUpdatedAt: string; sku?: string; slug?: string; nameAr?: string;
  nameEn?: string | null; descriptionAr?: string; descriptionEn?: string | null;
  condition?: 'NEW' | 'USED'; stockStatus?: StockStatus; isActive?: boolean;
  categoryId?: string; brandId?: string; variantConfiguration?: VariantConfigurationPayload;
  attributeConfiguration?: AttributeConfigurationPayload;
};

export function emptyProductDraft(): ProductDraft {
  return { sku: '', slug: '', nameAr: '', nameEn: '', descriptionAr: '', descriptionEn: '', clearNameEn: false, clearDescriptionEn: false, priceUsd: '',
    categoryId: '', brandId: '', condition: 'NEW', stockStatus: 'IN_STOCK', isActive: true,
    variantsEnabled: false, axisName: '', variants: [], attributes: [] };
}

/** The Admin DTO must include the complete list and stable IDs before we can
 * safely send its replacement-style attributeConfiguration PATCH. */
export function attributeSourceStatus(product: AdminProduct): 'ready' | 'unavailable' | 'malformed' {
  if (product.attributes === undefined) return 'unavailable';
  if (!Array.isArray(product.attributes) || product.attributes.length > 40) return 'malformed';
  const ids = new Set<string>();
  const names = new Set<string>();
  const definitions = new Set<string>();
  for (const item of product.attributes) {
    if (!item || typeof item.id !== 'string' || !UUID.test(item.id) || ids.has(item.id) ||
        typeof item.definitionId !== 'string' || !UUID.test(item.definitionId) || definitions.has(item.definitionId) ||
        typeof item.valueId !== 'string' || !UUID.test(item.valueId) ||
        typeof item.name?.ar !== 'string' || !item.name.ar.trim() ||
        typeof item.value?.ar !== 'string' || !item.value.ar.trim() ||
        (item.name.en != null && typeof item.name.en !== 'string') ||
        (item.value.en != null && typeof item.value.en !== 'string') ||
        !Number.isInteger(item.sortOrder) || item.sortOrder < 0 || item.sortOrder > 10_000) return 'malformed';
    const name = normalizeAttribute(item.name.ar);
    if (names.has(name)) return 'malformed';
    ids.add(item.id); names.add(name); definitions.add(item.definitionId);
  }
  return 'ready';
}

export function draftFromProduct(product: AdminProduct): ProductDraft {
  return {
    sku: product.sku, slug: product.slug, nameAr: product.name.ar,
    // The Admin DTO falls back to Arabic; equality cannot establish a stored translation.
    nameEn: product.name.en === product.name.ar ? '' : product.name.en,
    descriptionAr: product.description.ar,
    descriptionEn: product.description.en === product.description.ar ? '' : product.description.en,
    clearNameEn: false, clearDescriptionEn: false,
    priceUsd: formatUsdCents(product.priceUsdCents), categoryId: product.category.id,
    brandId: product.brand.id, condition: product.condition, stockStatus: product.stockStatus,
    isActive: product.isActive, variantsEnabled: product.variants?.enabled ?? false,
    axisName: product.variants?.axisName ?? '',
    variants: (product.variants?.items ?? []).map((item) => ({ key: item.id, id: item.id,
      value: item.value, priceUsd: formatUsdCents(item.priceUsdCents), stockStatus: item.stockStatus,
      imageId: item.imageId ?? '', isActive: item.isActive })),
    attributes: attributeSourceStatus(product) === 'ready' ? product.attributes!.map((item) => ({
      key: item.id, id: item.id, definitionId: item.definitionId, valueId: item.valueId,
      nameAr: item.name.ar, nameEn: item.name.en ?? '', valueAr: item.value.ar, valueEn: item.value.en ?? '',
    })) : [],
  };
}

function required(value: string, name: string, max: number): string {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > max) throw new ProductEditorError(`${name} is required (maximum ${max} characters).`);
  return trimmed;
}
function optional(value: string, name: string, max: number): string | undefined {
  const trimmed = value.trim();
  if (trimmed.length > max) throw new ProductEditorError(`${name} must be at most ${max} characters.`);
  return trimmed || undefined;
}
function identity(draft: ProductDraft) {
  const slug = required(draft.slug, 'Slug', 120);
  if (!SLUG.test(slug)) throw new ProductEditorError('Slug must use lowercase letters, numbers, and single hyphens.');
  const sku = optional(draft.sku, 'SKU', 100);
  if (sku && !SKU.test(sku)) throw new ProductEditorError('SKU must start with a letter or number and use only letters, numbers, hyphens, or underscores.');
  return { slug, sku };
}

export function buildCreatePayload(draft: ProductDraft): ProductCreatePayload {
  const { slug, sku } = identity(draft);
  const nameAr = required(draft.nameAr, 'Arabic name', 200);
  const nameEn = optional(draft.nameEn, 'English name', 200);
  const descriptionAr = optional(draft.descriptionAr, 'Arabic description', 10_000);
  const descriptionEn = optional(draft.descriptionEn, 'English description', 10_000);
  if (!draft.categoryId || !draft.brandId) throw new ProductEditorError('Select a category and brand.');
  return { slug, nameAr, priceUsdCents: parseUsdCents(draft.priceUsd),
    categoryId: draft.categoryId, brandId: draft.brandId,
    ...(sku ? { sku } : {}), ...(nameEn ? { nameEn } : {}),
    ...(descriptionAr ? { descriptionAr } : {}), ...(descriptionEn ? { descriptionEn } : {}) };
}

export function buildVariantConfiguration(draft: ProductDraft): VariantConfigurationPayload {
  if (draft.variants.length > 100) throw new ProductEditorError('A product can have at most 100 variant values.');
  if (draft.variantsEnabled && draft.isActive) throw new ProductEditorError('Hide the product before enabling variants. Publication is unavailable until the backend release.');
  if (draft.variantsEnabled && !draft.variants.some((variant) => variant.isActive)) throw new ProductEditorError('An enabled axis needs at least one active value.');
  if (!draft.variantsEnabled && draft.variants.some((variant) => variant.isActive)) throw new ProductEditorError('Archive every active variant before disabling the axis.');
  const seen = new Set<string>();
  const variants = draft.variants.map((variant, sortOrder) => {
    const value = required(variant.value, 'Variant value', 120).replace(/\s+/gu, ' ');
    const normalized = normalizeValue(value);
    if (seen.has(normalized)) throw new ProductEditorError(`Duplicate variant value: ${value}. Archived values must also be unique.`);
    seen.add(normalized);
    if (sortOrder > 10_000) throw new ProductEditorError('Variant order exceeds the supported range.');
    return { ...(variant.id ? { id: variant.id } : {}), value,
      priceUsdCents: parseUsdCents(variant.priceUsd), stockStatus: variant.stockStatus,
      ...(variant.imageId ? { imageId: variant.imageId } : variant.id ? { imageId: null } : {}),
      sortOrder, isActive: variant.isActive };
  });
  if (draft.variantsEnabled) return { enabled: true, axisName: required(draft.axisName, 'Variant axis name', 80), variants };
  return { enabled: false, variants };
}

export function buildAttributeConfiguration(product: AdminProduct, draft: ProductDraft): AttributeConfigurationPayload {
  const source = attributeSourceStatus(product);
  if (source !== 'ready') throw new ProductEditorError(source === 'unavailable'
    ? 'The API did not return structured attributes. Attribute editing is unavailable until that contract is deployed.'
    : 'The API returned incomplete attribute IDs or labels. Refresh before editing attributes.');
  if (draft.attributes.length > 40) throw new ProductEditorError('A product can have at most 40 structured attributes.');
  const existing = new Map(product.attributes!.map((item) => [item.id, item]));
  const seenIds = new Set<string>();
  const seenNames = new Set<string>();
  const items = draft.attributes.map((attribute, sortOrder) => {
    if (attribute.id && (seenIds.has(attribute.id) || !existing.has(attribute.id))) throw new ProductEditorError('An attribute association ID is duplicated or no longer belongs to this product. Refresh before saving.');
    if (attribute.id) seenIds.add(attribute.id);
    const original = attribute.id ? existing.get(attribute.id) : undefined;
    if (original && (attribute.definitionId !== original.definitionId || attribute.valueId !== original.valueId)) throw new ProductEditorError('Attribute reference IDs changed. Refresh before saving.');
    if (!attribute.id && (attribute.definitionId || attribute.valueId)) throw new ProductEditorError('New attributes cannot supply reference IDs.');
    const nameAr = required(attribute.nameAr, 'Arabic attribute name', 80).replace(/\s+/gu, ' ');
    const valueAr = required(attribute.valueAr, 'Arabic attribute value', 160).replace(/\s+/gu, ' ');
    const nameEn = optional(attribute.nameEn, 'English attribute name', 80);
    const valueEn = optional(attribute.valueEn, 'English attribute value', 160);
    const normalizedName = normalizeAttribute(nameAr);
    if (seenNames.has(normalizedName)) throw new ProductEditorError(`Duplicate attribute name: ${nameAr}. Each product can use a definition once.`);
    seenNames.add(normalizedName);
    if (original && normalizeAttribute(nameAr) === normalizeAttribute(original.name.ar) && (nameEn ?? '') !== (original.name.en ?? '')) throw new ProductEditorError('An existing shared definition’s English label cannot be changed here. Change its Arabic name or leave the English label as returned.');
    if (original && normalizeAttribute(valueAr) === normalizeAttribute(original.value.ar) && (valueEn ?? '') !== (original.value.en ?? '')) throw new ProductEditorError('An existing shared value’s English label cannot be changed here. Change its Arabic value or leave the English label as returned.');
    return { ...(attribute.id ? { id: attribute.id } : {}), nameAr, ...(nameEn ? { nameEn } : {}),
      valueAr, ...(valueEn ? { valueEn } : {}), sortOrder };
  });
  return { items };
}

function attributesChanged(product: AdminProduct, draft: ProductDraft): boolean {
  return JSON.stringify(draft.attributes) !== JSON.stringify(draftFromProduct(product).attributes);
}

export function buildPatchPayload(product: AdminProduct, draft: ProductDraft): ProductPatchPayload | null {
  const patch: ProductPatchPayload = { id: product.id, expectedUpdatedAt: product.updatedAt };
  const { slug, sku } = identity(draft);
  if (!sku) throw new ProductEditorError('An existing SKU cannot be cleared. Leave its value unchanged or enter a valid replacement.');
  const nameAr = required(draft.nameAr, 'Arabic name', 200);
  const descriptionAr = required(draft.descriptionAr, 'Arabic description', 10_000);
  const nameEn = optional(draft.nameEn, 'English name', 200);
  const descriptionEn = optional(draft.descriptionEn, 'English description', 10_000);
  if (slug !== product.slug) patch.slug = slug;
  if (sku && sku !== product.sku) patch.sku = sku;
  if (nameAr !== product.name.ar) patch.nameAr = nameAr;
  if (descriptionAr !== product.description.ar) patch.descriptionAr = descriptionAr;
  // Equal Arabic/English DTO values may be fallback or a real translation. Omission preserves either.
  const originalNameEn = product.name.en === product.name.ar ? '' : product.name.en;
  const originalDescriptionEn = product.description.en === product.description.ar ? '' : product.description.en;
  if (draft.clearNameEn || (nameEn ?? '') !== originalNameEn) patch.nameEn = draft.clearNameEn ? null : nameEn ?? null;
  if (draft.clearDescriptionEn || (descriptionEn ?? '') !== originalDescriptionEn) patch.descriptionEn = draft.clearDescriptionEn ? null : descriptionEn ?? null;
  if (draft.condition !== product.condition) patch.condition = draft.condition;
  if (draft.stockStatus !== product.stockStatus && !draft.variantsEnabled) patch.stockStatus = draft.stockStatus;
  if (draft.isActive !== product.isActive) patch.isActive = draft.isActive;
  if (draft.categoryId !== product.category.id) patch.categoryId = required(draft.categoryId, 'Category', 100);
  if (draft.brandId !== product.brand.id) patch.brandId = required(draft.brandId, 'Brand', 100);
  const originalDraft = draftFromProduct(product);
  if (JSON.stringify({ enabled: draft.variantsEnabled, axis: draft.axisName, values: draft.variants }) !==
      JSON.stringify({ enabled: originalDraft.variantsEnabled, axis: originalDraft.axisName, values: originalDraft.variants })) {
    if (!product.variants) throw new ProductEditorError('This API has not released variant editing yet. Refresh after the backend deployment.');
    patch.variantConfiguration = buildVariantConfiguration(draft);
  }
  if (attributesChanged(product, draft)) throw new ProductEditorError('Attribute editing is unavailable until the API documents shared-record resolution and preservation of existing extraSpecs.');
  if (draft.variantsEnabled && draft.isActive) throw new ProductEditorError('Variant-enabled products cannot be published until the backend release.');
  if (product.variants?.enabled && !draft.variantsEnabled && draft.isActive) throw new ProductEditorError('Save the archived and disabled variants while hidden. Publish the simple product in a separate save.');
  return Object.keys(patch).length > 2 ? patch : null;
}

export function productErrorMessage(error: unknown): string {
  if (!(error instanceof Error)) return 'The product request failed. Retry or refresh.';
  const response = error as Error & { status?: number; code?: string; requestId?: string };
  const messages: Record<string, string> = {
    VALIDATION_ERROR: 'The API rejected the product fields. Check required names, attributes, identifiers, prices, and whether the new API is deployed.',
    INVALID_VARIANT: 'The API rejected variant values or IDs. Refresh the product and check for duplicates.',
    INVALID_VARIANT_IMAGE: 'The selected variant image no longer belongs to this product. Refresh and choose another image.',
    INVALID_ATTRIBUTE: 'The API rejected the attributes. Refresh the product and review the returned error before retrying.',
    INVALID_REFERENCE: 'The category or brand is missing or inactive. Refresh the list and choose an active one.',
    PRODUCT_CONFLICT: 'This product changed, or its SKU/slug is already used. Refresh before retrying.',
    VARIANT_DISABLE_CONFLICT: 'Archive every active variant before disabling the axis.',
    VARIANT_OFFER_CONFLICT: 'This product has an enabled offer. Disable the offer before enabling variants.',
    VARIANT_PUBLIC_RELEASE_REQUIRED: 'Variant-enabled products must stay hidden until the backend publication release.',
  };
  const message = response.code && messages[response.code] ? messages[response.code] : error.message;
  return response.requestId ? `${message} Request ID: ${response.requestId}` : message;
}

export class ProductSaveError extends Error {
  readonly product?: AdminProduct;
  readonly draft: ProductDraft;
  readonly created: boolean;
  readonly reason: unknown;
  constructor(reason: unknown, product: AdminProduct | undefined, draft: ProductDraft, created: boolean) {
    super(productErrorMessage(reason));
    this.product = product; this.draft = draft; this.created = created; this.reason = reason;
  }
}

/** A new variant draft must be rejected before any mutation: POST creates an
 * immediately visible simple product and has no atomic unpublished variant path. */
export async function saveProductDraft(
  product: AdminProduct | undefined,
  initialDraft: ProductDraft,
  mutate: (method: 'POST' | 'PATCH', payload: ProductCreatePayload | ProductPatchPayload) => Promise<AdminProduct>,
  onProgress: (product: AdminProduct, draft: ProductDraft) => void = () => {},
): Promise<AdminProduct> {
  let current = product;
  let draft = initialDraft;
  let created = false;
  try {
    if (!current && draft.variantsEnabled) throw new ProductEditorError(VARIANT_CREATION_UNAVAILABLE);
    if (!current && draft.attributes.length) throw new ProductEditorError('Create the basic product first. Structured attributes are supported only by a later product PATCH.');
    if (draft.variantsEnabled) buildVariantConfiguration(draft);
    if (current) buildPatchPayload(current, draft);
    if (!current) {
      current = await mutate('POST', buildCreatePayload(draft));
      created = true;
      draft = { ...draft, sku: current.sku,
        descriptionAr: draft.descriptionAr.trim() ? draft.descriptionAr : current.description.ar };
      onProgress(current, draft);
    }
    if (draft.variantsEnabled && current.isActive) {
      current = await mutate('PATCH', { id: current.id, expectedUpdatedAt: current.updatedAt, isActive: false });
      onProgress(current, draft);
    }
    if (draft.variantsEnabled && !current.variants) {
      throw new ProductEditorError('The API has not released variant editing yet. The basic product was saved and hidden; retry variant setup after deployment.');
    }
    const patch = buildPatchPayload(current, draft);
    if (patch) current = await mutate('PATCH', patch);
    return current;
  } catch (reason) { throw new ProductSaveError(reason, current, draft, created); }
}
