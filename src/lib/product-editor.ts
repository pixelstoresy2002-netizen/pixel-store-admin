import { laptopFieldFor, specificationIdentity, resolveTranslatedSpecifications } from './product-specifications.ts';
import { creationSlug } from './creation-slug.ts';
import { ApiError } from './api.ts';
import { readProductUses, isSuitableUse } from './product-uses.ts';
import type { AdminProduct, StockStatus } from '../types/api.ts';
import { hydrateGallery, serializeGallery, type GalleryDraft, type GalleryItem } from './gallery.ts';

const MAX_CENTS = 100_000_000n;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const normalizeValue = (value: string) => value.trim().replace(/\s+/gu, ' ').toLocaleLowerCase('en-US');
const normalizeAttribute = specificationIdentity;

export class ProductEditorError extends Error {}

export const VARIANT_CREATION_UNAVAILABLE = 'Atomic variant creation could not be verified for the configured API. Retry when its published contract is available.';
export const ATTRIBUTE_WRITE_UNAVAILABLE = 'Attribute editing is unavailable until the configured API deployment is verified to preserve existing extraSpecs.';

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
  imageId: string; draftImageKey?: string; isActive: boolean;
};
export type AttributeDraft = {
  key: string; id?: string; definitionId?: string; valueId?: string;
  replaceByText?: true;
  nameAr: string; nameEn: string; valueAr: string; valueEn: string;
};
export type ProductDraft = {
  slugSeed?: string; slug: string; nameAr: string; nameEn: string; descriptionAr: string; descriptionEn: string;
  priceUsd: string; categoryId: string; brandId: string; condition: 'NEW' | 'USED';
  stockStatus: StockStatus; isActive: boolean; variantsEnabled: boolean; axisName: string;
  variants: VariantDraft[];
  attributes: AttributeDraft[];
  pendingSpecification?: AttributeDraft;
  attributeCreateMissing?: boolean;
  gallery?: GalleryDraft[];
  useCaseTagIds?: string[];
  merchandising?: { isFeatured: boolean; isBestSeller: boolean; isNewArrival: boolean; sortOrder: string };
  laptopSpecs?: { processor: string | null; memory: string | null; storage: string | null; display: string | null } | null;
};

export type ProductCreatePayload = {
  slug: string; nameAr: string; priceUsdCents: number; categoryId: string; brandId: string;
  sku?: string; nameEn?: string; descriptionAr?: string; descriptionEn?: string;
  variantConfiguration?: { enabled: true; axisName: string; variants: Array<Omit<VariantValuePayload, 'id' | 'imageId'>> };
};
export type VariantValuePayload = { id?: string; value: string; priceUsdCents: number; stockStatus: StockStatus; imageId?: string | null; sortOrder: number; isActive: boolean };
export type VariantConfigurationPayload =
  | { enabled: true; axisName: string; variants: VariantValuePayload[] }
  | { enabled: false; variants: VariantValuePayload[] };
export type AttributeValuePayload = { id?: string; nameAr: string; nameEn?: string; valueAr: string; valueEn?: string; sortOrder: number } | { id?: string; definitionId: string; valueId: string; sortOrder: number };
export type AttributeConfigurationPayload = { items: AttributeValuePayload[]; createMissing: boolean };
export type ProductPatchPayload = {
  id: string; expectedUpdatedAt: string; sku?: string; slug?: string; nameAr?: string;
  nameEn?: string | null; descriptionAr?: string; descriptionEn?: string | null;
  condition?: 'NEW' | 'USED'; stockStatus?: StockStatus; priceUsdCents?: number; isActive?: boolean;
  categoryId?: string; brandId?: string; variantConfiguration?: VariantConfigurationPayload;
  attributeConfiguration?: AttributeConfigurationPayload;
  galleryConfiguration?: { items: GalleryItem[] };
  useCaseTagIds?: string[];
  isFeatured?: boolean; isBestSeller?: boolean; isNewArrival?: boolean; sortOrder?: number;
  laptopSpecs?: Partial<{ processor: string | null; memory: string | null; storage: string | null; display: string | null }> | null;
};

export function emptyProductDraft(): ProductDraft {
  return { slugSeed: crypto.randomUUID(), slug: '', nameAr: '', nameEn: '', descriptionAr: '', descriptionEn: '', priceUsd: '',
    categoryId: '', brandId: '', useCaseTagIds: [], condition: 'NEW', stockStatus: 'IN_STOCK', isActive: true,
    variantsEnabled: false, axisName: '', variants: [], gallery: [], attributes: [], attributeCreateMissing: false };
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
    slug: product.slug, nameAr: product.name.ar,
    nameEn: product.name.en,
    descriptionAr: product.description.ar,
    descriptionEn: product.description.en,

    priceUsd: formatUsdCents(product.priceUsdCents), categoryId: product.category.id,
    brandId: product.brand.id, condition: product.condition, stockStatus: product.stockStatus,
    isActive: product.isActive, variantsEnabled: product.variants?.enabled ?? false,
    axisName: product.variants?.axisName ?? '',
    variants: (product.variants?.items ?? []).slice().sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id)).map((item) => ({ key: item.id, id: item.id,
      value: item.value, priceUsd: formatUsdCents(item.priceUsdCents), stockStatus: item.stockStatus,
      imageId: item.imageId ?? '', isActive: item.isActive })),
    attributes: attributeSourceStatus(product) === 'ready' ? product.attributes!.slice().sort((a, b) => a.sortOrder - b.sortOrder).map((item) => ({
      key: item.id, id: item.id, definitionId: item.definitionId, valueId: item.valueId,
      nameAr: item.name.ar, nameEn: item.name.en ?? '', valueAr: item.value.ar, valueEn: item.value.en ?? '',
    })) : [],
    gallery: hydrateGallery(Array.isArray(product.images) ? [...product.images].sort((a, b) => a?.sortOrder - b?.sortOrder) : undefined),
    useCaseTagIds: Array.isArray(product.useCaseTags) && product.useCaseTags.length <= 20 && product.useCaseTags.every((tag) => tag && typeof tag.id === 'string' && UUID.test(tag.id)) && new Set(product.useCaseTags.map((tag) => tag.id)).size === product.useCaseTags.length ? product.useCaseTags.map((tag) => tag.id) : undefined,
    merchandising: product.merchandising && typeof product.merchandising.isFeatured === 'boolean' && typeof product.merchandising.isBestSeller === 'boolean' && typeof product.merchandising.isNewArrival === 'boolean' && Number.isInteger(product.merchandising.sortOrder) && product.merchandising.sortOrder >= 0 && product.merchandising.sortOrder <= 10000 ? { isFeatured: product.merchandising.isFeatured, isBestSeller: product.merchandising.isBestSeller, isNewArrival: product.merchandising.isNewArrival, sortOrder: String(product.merchandising.sortOrder) } : undefined,
    laptopSpecs: product.laptopSpecs === null ? null : product.laptopSpecs && (['processor', 'memory', 'storage', 'display'] as const).every((key) => product.laptopSpecs?.[key] === null || typeof product.laptopSpecs?.[key] === 'string') ? { ...product.laptopSpecs } : undefined,
  };
}

// Draft array order is the sortOrder written by buildVariantConfiguration.
export function defaultImageOption(draft: ProductDraft) {
  if (!draft.variantsEnabled) return undefined;
  const option = draft.variants.find(item => item.isActive && item.stockStatus !== 'OUT_OF_STOCK');
  return option && draft.gallery?.some(image => image.key === optionImageKey(option)) ? option : undefined;
}

export function optionImageKey(option: VariantDraft) {
  return option.draftImageKey ?? option.imageId;
}

export function productGalleryOrder(draft: ProductDraft) {
  const option = defaultImageOption(draft);
  const gallery = draft.gallery;
  if (!option || !gallery) return gallery;
  const key = optionImageKey(option);
  if (gallery[0]?.key === key) return gallery;
  return [...gallery.filter(item => item.key === key), ...gallery.filter(item => item.key !== key)];
}

function withOptionImage(option: VariantDraft, image?: GalleryDraft): VariantDraft {
  return { ...option, imageId: image?.id ?? '', draftImageKey: image?.mediaId ? image.key : undefined };
}

export function selectOptionImage(draft: ProductDraft, optionKey: string, imageKey: string): ProductDraft {
  const gallery = productGalleryOrder(draft);
  const image = gallery?.find(row => row.key === imageKey);
  if (imageKey && !image) return draft;
  const next = { ...draft, gallery, variants: draft.variants.map(option =>
    option.key === optionKey ? withOptionImage(option, image) : option) };
  return { ...next, gallery: productGalleryOrder(next) };
}

export function changeProductGallery(draft: ProductDraft, gallery: GalleryDraft[]): ProductDraft {
  const removed = draft.gallery?.filter(image => !gallery.some(row => row.key === image.key));
  if (removed?.some(image => draft.variants.some(option => optionImageKey(option) === image.key))) return draft;
  const option = defaultImageOption(draft);
  if (!option || gallery[0]?.key === optionImageKey(option)) return { ...draft, gallery };
  return { ...draft, gallery, variants: draft.variants.map(row =>
    row.key === option.key ? withOptionImage(row, gallery[0]) : row) };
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
export function buildCreatePayload(draft: ProductDraft): ProductCreatePayload {
  if (draft.gallery?.length) throw new ProductEditorError('Creating a product with a gallery in one save is unavailable. Your draft is still here.');
  const nameAr = required(draft.nameAr, 'Arabic name', 200);
  const nameEn = optional(draft.nameEn, 'English name', 200);
  const descriptionAr = optional(draft.descriptionAr, 'Arabic description', 10_000);
  const descriptionEn = optional(draft.descriptionEn, 'English description', 10_000);
  if (!draft.categoryId || !draft.brandId) throw new ProductEditorError('Select a category and brand.');
  const slug = draft.slug || creationSlug(nameEn || nameAr, required(draft.slugSeed ?? '', 'Draft key', 36));
  if (slug.length > 120 || !SLUG.test(slug)) throw new ProductEditorError('Invalid product link.');
  return { slug, nameAr, priceUsdCents: parseUsdCents(draft.priceUsd),
    categoryId: draft.categoryId, brandId: draft.brandId,
    ...(nameEn ? { nameEn } : {}),
    ...(descriptionAr ? { descriptionAr } : {}), ...(descriptionEn ? { descriptionEn } : {}) };
}

export function buildVariantConfiguration(draft: ProductDraft): VariantConfigurationPayload {
  if (draft.variants.some(option => option.draftImageKey)) {
    throw new ProductEditorError('A new gallery image cannot yet be linked to an option in the same save. Your draft is still here.');
  }
  if (draft.variants.length > 100) throw new ProductEditorError('A product can have at most 100 variant values.');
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
  const seenDefinitions = new Set<string>();
  const items = draft.attributes.map((attribute, sortOrder) => {
    if (attribute.id && (seenIds.has(attribute.id) || !existing.has(attribute.id))) throw new ProductEditorError('An attribute association ID is duplicated or no longer belongs to this product. Refresh before saving.');
    if (attribute.id) seenIds.add(attribute.id);
    const original = attribute.id ? existing.get(attribute.id) : undefined;
    const explicitReplacement = original && attribute.replaceByText && !attribute.definitionId && !attribute.valueId;
    if (original && !explicitReplacement && attribute.definitionId !== original.definitionId) throw new ProductEditorError('Attribute reference IDs changed. Refresh before saving.');
    const nameAr = required(attribute.nameAr, 'Arabic attribute name', 80).replace(/\s+/gu, ' ');
    const valueAr = required(attribute.valueAr, 'Arabic attribute value', 160).replace(/\s+/gu, ' ');
    const nameEn = optional(attribute.nameEn, 'English attribute name', 80);
    const valueEn = optional(attribute.valueEn, 'English attribute value', 160);
    const deviceKey = laptopFieldFor(nameAr, nameEn ?? '');
    if (deviceKey && draft.laptopSpecs?.[deviceKey] && !(original && product.laptopSpecs?.[deviceKey])) throw new ProductEditorError('This specification already has a device field. Edit or clear the existing value first.');
    const normalizedName = normalizeAttribute(nameAr);
    if (seenNames.has(normalizedName)) throw new ProductEditorError(`Duplicate attribute name: ${nameAr}. Each product can use a definition once.`);
    seenNames.add(normalizedName);
    const textForExisting = original && !attribute.valueId && attribute.definitionId === original.definitionId;
    if (!textForExisting && (attribute.definitionId || attribute.valueId) &&
        (!UUID.test(attribute.definitionId ?? '') || !UUID.test(attribute.valueId ?? ''))) {
      throw new ProductEditorError('Select a valid attribute definition and value.');
    }
    if (attribute.definitionId) {
      if (seenDefinitions.has(attribute.definitionId)) throw new ProductEditorError('Each attribute definition can be used only once.');
      seenDefinitions.add(attribute.definitionId);
    }
    if (textForExisting) {
      if (attribute.nameAr !== original.name.ar || attribute.nameEn !== (original.name.en ?? '')) throw new ProductEditorError('Attribute reference IDs changed. Refresh before saving.');
      return { id: original.id, nameAr, ...(nameEn ? { nameEn } : {}), valueAr, ...(valueEn ? { valueEn } : {}), sortOrder };
    }
    if (attribute.definitionId && attribute.valueId) {
      if (original && (attribute.nameAr !== original.name.ar || attribute.nameEn !== (original.name.en ?? '') || (attribute.valueId === original.valueId && (attribute.valueAr !== original.value.ar || attribute.valueEn !== (original.value.en ?? ''))))) throw new ProductEditorError('Existing canonical labels cannot be edited. Remove the association and select another value.');
      return { ...(attribute.id ? { id: attribute.id } : {}), definitionId: attribute.definitionId, valueId: attribute.valueId, sortOrder };
    }
    if (attribute.id && !explicitReplacement) throw new ProductEditorError('Existing associations must retain their reference IDs.');
    return { ...(explicitReplacement ? { id: original.id } : {}), nameAr, ...(nameEn ? { nameEn } : {}),
      valueAr, ...(valueEn ? { valueEn } : {}), sortOrder };
  });
  return { items, createMissing: draft.attributeCreateMissing === true };
}

function attributesChanged(product: AdminProduct, draft: ProductDraft): boolean {
  const original = draftFromProduct(product).attributes;
  const fields = ['id', 'definitionId', 'valueId', 'nameAr', 'nameEn', 'valueAr', 'valueEn'] as const;
  return original.length !== draft.attributes.length ||
    draft.attributes.some((item, i) => fields.some((field) => item[field] !== original[i][field]));
}

export function buildPatchPayload(product: AdminProduct, draft: ProductDraft): ProductPatchPayload | null {
  const patch: ProductPatchPayload = { id: product.id, expectedUpdatedAt: product.updatedAt };
  const nameAr = required(draft.nameAr, 'Arabic name', 200);
  const descriptionAr = draft.descriptionAr === product.description.ar ? product.description.ar : required(draft.descriptionAr, 'Arabic description', 10_000);
  const nameEn = optional(draft.nameEn, 'English name', 200);
  const descriptionEn = optional(draft.descriptionEn, 'English description', 10_000);
  if (nameAr !== product.name.ar) patch.nameAr = nameAr;
  if (descriptionAr !== product.description.ar) patch.descriptionAr = descriptionAr;
  // English reads may contain Arabic fallback text. Only an edited field is written.
  if ((nameEn ?? '') !== product.name.en) patch.nameEn = nameEn ?? null;
  if ((descriptionEn ?? '') !== product.description.en) patch.descriptionEn = descriptionEn ?? null;
  if (draft.condition !== product.condition) patch.condition = draft.condition;
  if (draft.stockStatus !== product.stockStatus && !draft.variantsEnabled) patch.stockStatus = draft.stockStatus;
  const priceUsdCents = parseUsdCents(draft.priceUsd);
  if (priceUsdCents !== product.priceUsdCents) {
    if (draft.variantsEnabled || product.variants?.enabled) throw new ProductEditorError('Product price cannot be changed while variants are enabled.');
    patch.priceUsdCents = priceUsdCents;
  }
  if (draft.isActive !== product.isActive) patch.isActive = draft.isActive;
  if (draft.categoryId !== product.category.id) patch.categoryId = required(draft.categoryId, 'Category', 100);
  if (draft.brandId !== product.brand.id) patch.brandId = required(draft.brandId, 'Brand', 100);
  const originalDraft = draftFromProduct(product);
  if (JSON.stringify({ enabled: draft.variantsEnabled, axis: draft.axisName, values: draft.variants }) !==
      JSON.stringify({ enabled: originalDraft.variantsEnabled, axis: originalDraft.axisName, values: originalDraft.variants })) {
    if (!product.variants) throw new ProductEditorError('This API has not released variant editing yet. Refresh after the backend deployment.');
    if (!Array.isArray(product.variants.items)) throw new ProductEditorError('Refresh the product to verify its existing variant IDs.');
    const stored = new Map(product.variants.items.map((item) => [item.id, item]));
    const retained = draft.variants.flatMap((variant) => variant.id ? [variant.id] : []);
    if (retained.length !== product.variants.items.length || new Set(retained).size !== retained.length ||
        retained.some((id) => !UUID.test(id) || !stored.has(id))) {
      throw new ProductEditorError('Refresh the product to verify its existing variant IDs.');
    }
    for (const variant of draft.variants) {
      if (variant.imageId && variant.imageId !== (variant.id && stored.get(variant.id)?.imageId) &&
          !product.images?.some((image) => image.id === variant.imageId)) {
        throw new ProductEditorError('Select a variant image from this product gallery.');
      }
    }
    patch.variantConfiguration = buildVariantConfiguration(draft);
  }
  if (attributesChanged(product, draft)) patch.attributeConfiguration = buildAttributeConfiguration(product, draft);
  const gallery = productGalleryOrder(draft);
  if (JSON.stringify(gallery) !== JSON.stringify(originalDraft.gallery)) {
    if (!originalDraft.gallery || !gallery) throw new ProductEditorError('The existing gallery could not be verified.');
    const referenced = [...draft.variants, ...originalDraft.variants].flatMap(row => row.imageId ? [row.imageId] : []);
    patch.galleryConfiguration = serializeGallery(originalDraft.gallery, gallery, referenced);
  }
  if (JSON.stringify(draft.useCaseTagIds) !== JSON.stringify(originalDraft.useCaseTagIds)) {
    if (!originalDraft.useCaseTagIds || !draft.useCaseTagIds || draft.useCaseTagIds.length > 20 || new Set(draft.useCaseTagIds).size !== draft.useCaseTagIds.length || draft.useCaseTagIds.some((id) => !UUID.test(id))) throw new ProductEditorError('The selected product uses could not be verified.');
    if (draft.useCaseTagIds.length !== originalDraft.useCaseTagIds.length ||
        draft.useCaseTagIds.some(id => !originalDraft.useCaseTagIds!.includes(id))) patch.useCaseTagIds = draft.useCaseTagIds;
  }
  if (JSON.stringify(draft.merchandising) !== JSON.stringify(originalDraft.merchandising)) {
    if (!originalDraft.merchandising || !draft.merchandising) throw new ProductEditorError('The product merchandising data could not be verified.');
    for (const key of ['isFeatured', 'isBestSeller', 'isNewArrival'] as const) if (draft.merchandising[key] !== originalDraft.merchandising[key]) patch[key] = draft.merchandising[key];
  }
  if (JSON.stringify(draft.laptopSpecs) !== JSON.stringify(originalDraft.laptopSpecs)) {
    if (originalDraft.laptopSpecs === undefined || draft.laptopSpecs === undefined) throw new ProductEditorError('The laptop specifications could not be verified.');
    if (draft.laptopSpecs === null) patch.laptopSpecs = null;
    else { const changed: NonNullable<ProductPatchPayload['laptopSpecs']> = {}; for (const key of ['processor', 'memory', 'storage', 'display'] as const) { const value = draft.laptopSpecs[key]; if (value !== null && (typeof value !== 'string' || value.length > 200)) throw new ProductEditorError('A laptop specification exceeds 200 characters.'); if (value !== (originalDraft.laptopSpecs?.[key] ?? null)) changed[key] = value; } if (!Object.keys(changed).length) throw new ProductEditorError('Enter at least one laptop specification.'); patch.laptopSpecs = changed; }
  }
  return Object.keys(patch).length > 2 ? patch : null;
}

export function productErrorMessage(error: unknown): string {
  if (!(error instanceof Error)) return 'The product request failed. Retry or refresh.';
  const response = error as Error & { status?: number; code?: string; requestId?: string };
  const messages: Record<string, string> = {
    VALIDATION_ERROR: 'The API rejected the product fields. Check required names, attributes, identifiers, prices, and whether the new API is deployed.',
    INVALID_VARIANT: 'The API rejected variant values or IDs. Refresh the product and check for duplicates.',
    INVALID_VARIANT_IMAGE: 'The selected variant image no longer belongs to this product. Refresh and choose another image.',
    INVALID_ATTRIBUTE: 'Check for duplicate specification names and conflicting English translations before retrying.',
    INVALID_TAG: 'Review the selected uses and choose active uses for this category.',
    INVALID_REFERENCE: 'The category or brand is missing or inactive. Refresh the list and choose an active one.',
    PRODUCT_OFFER_PRICE_CONFLICT: 'The product price must exceed its enabled offer price.',
    GALLERY_VARIANT_CONFLICT: 'A variant still uses this image. Change its image before removing it from the gallery.',
    PRODUCT_CONFLICT: 'Product details conflict with an existing record. Refresh before retrying.',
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

export async function saveProductDraft(
  product: AdminProduct | undefined,
  initialDraft: ProductDraft,
  mutate: (method: 'POST' | 'PATCH', payload: ProductCreatePayload | ProductPatchPayload) => Promise<AdminProduct>,
  onProgress: (product: AdminProduct, draft: ProductDraft) => void = () => {},
  verifyAtomicCreate: () => Promise<boolean> = async () => false,
  verifyRelease: () => Promise<boolean> = async () => false,
): Promise<AdminProduct> {
  let current = product;
  let draft = initialDraft;
  let created = false;
  async function write(method: 'POST' | 'PATCH', payload: ProductCreatePayload | ProductPatchPayload) {
    if (!await verifyRelease()) {
      throw new ProductEditorError('attributeConfiguration' in payload ? ATTRIBUTE_WRITE_UNAVAILABLE : 'The configured API release could not be verified.');
    }
    if ('attributeConfiguration' in payload && payload.attributeConfiguration) {
      const configuration = payload.attributeConfiguration;
      const items = await resolveTranslatedSpecifications(configuration.items);
      const saved = await mutate(method, { ...payload, attributeConfiguration: { ...configuration, items } });
      // Another product can create a canonical label between the lookup and our PATCH.
      for (const item of items) {
        if (!('nameAr' in item) || !(item.nameEn || item.valueEn)) continue;
        const row = attributeSourceStatus(saved) === 'ready' && saved.attributes?.find(row => row.sortOrder === item.sortOrder);
        if (!row || (item.id && item.id !== row.id) || normalizeAttribute(row.name.ar) !== normalizeAttribute(item.nameAr) ||
          normalizeAttribute(row.value.ar) !== normalizeAttribute(item.valueAr) ||
          (item.nameEn && normalizeAttribute(row.name.en ?? '') !== normalizeAttribute(item.nameEn)) ||
          (item.valueEn && normalizeAttribute(row.value.en ?? '') !== normalizeAttribute(item.valueEn))) {
          throw new ApiError('The saved specification differs from the draft. Review the product before retrying.', 200, undefined, 'UNCONFIRMED_SAVE');
        }
      }
      return saved;
    }
    return mutate(method, payload);
  }
  try {
    if (draft.pendingSpecification) throw new ProductEditorError('Apply or cancel the open specification before saving the product.');
    if (!current && draft.useCaseTagIds?.length) throw new ProductEditorError('Create the product before attaching suitable uses.');
    if (!current && draft.gallery?.length) throw new ProductEditorError('Creating a product with a gallery in one save is unavailable. Your draft is still here.');
    if (!current && (draft.attributes.length || Object.values(draft.laptopSpecs ?? {}).some(Boolean))) throw new ProductEditorError('Specifications can only be saved on an existing product. Your draft is still here.');
    if (!current && draft.variantsEnabled) {
      if (draft.isActive) throw new ProductEditorError('New variant products must be created hidden.');
      if (draft.variants.some((variant) => variant.id || variant.imageId)) throw new ProductEditorError('Initial variants cannot include IDs or images.');
      if (draft.condition !== 'NEW') throw new ProductEditorError('Initial variant creation cannot set the product condition. Change it after creation.');
      const configuration = buildVariantConfiguration(draft);
      if (!configuration.enabled) throw new ProductEditorError('An enabled variant axis is required.');
      const payload = buildCreatePayload(draft);
      payload.variantConfiguration = { enabled: true, axisName: configuration.axisName, variants: configuration.variants.map(({ value, priceUsdCents, stockStatus, sortOrder, isActive }) => ({ value, priceUsdCents, stockStatus, sortOrder, isActive })) };
      if (!await verifyAtomicCreate()) throw new ProductEditorError(VARIANT_CREATION_UNAVAILABLE);
      return await write('POST', payload);
    }
    if (!current) {
      if (!draft.isActive || draft.condition !== 'NEW' || draft.stockStatus !== 'IN_STOCK') {
        throw new ProductEditorError('Visibility, condition and product stock can only be changed after creation.');
      }
      current = await write('POST', buildCreatePayload(draft));
      created = true;
      draft = draftFromProduct(current);
      onProgress(current, draft);
      return current;
    }
    const patch = buildPatchPayload(current, draft);
    if (patch?.categoryId && !draft.useCaseTagIds) throw new ProductEditorError('The selected product uses could not be verified.');
    if ((patch?.categoryId || patch?.useCaseTagIds) && draft.useCaseTagIds?.length) {
      const directory = await readProductUses(draft.categoryId, draft.useCaseTagIds, 0, '', new Map());
      if (!draft.useCaseTagIds.every(id => isSuitableUse(directory.rows.get(id), draft.categoryId))) {
        throw new ProductEditorError('Review the uses unavailable for this category before saving.');
      }
    }
    if (patch) current = await write('PATCH', patch);
    return current;
  } catch (reason) { throw new ProductSaveError(reason, current, draft, created); }
}
