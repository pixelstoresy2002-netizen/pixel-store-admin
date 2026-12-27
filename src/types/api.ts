export type Language = 'ar' | 'en';
export type ProductCondition = 'NEW' | 'USED';
export type StockStatus = 'IN_STOCK' | 'OUT_OF_STOCK' | 'ON_REQUEST';
export type CustomerRequestStatus = 'NEW' | 'CONTACTED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
export type Bilingual = { ar: string; en: string };
export type PublicService = {
  id: string; slug: string; name: Bilingual; shortDescription: Bilingual; description: Bilingual;
  highlights: unknown; workflowSteps: unknown; isFeatured: boolean;
  images: Array<{ url: string; alt: Bilingual; sortOrder: number }>;
};
export type PublicBanner = {
  id: string; kind: 'HERO' | 'PROMO'; title: Bilingual; subtitle: Bilingual;
  imageUrl: string; destinationUrl: string | null; destinationLabel: Bilingual;
};
export type PublicOffer = {
  id: string; title: Bilingual; description: Bilingual;
  priceUsdCents: number; basePriceUsdCents: number; savingsUsdCents: number;
  startsAt: string; endsAt: string;
  product: { id: string; slug: string; sku: string; name: Bilingual };
};

export type AdminProduct = {
  id: string; sku: string; slug: string; name: Bilingual; description: Bilingual;
  category: { id: string; slug: string; name: Bilingual };
  brand: { id: string; slug: string; name: string };
  condition: ProductCondition; isActive: boolean; stockStatus: StockStatus; priceUsdCents: number;
  variants?: {
    enabled: boolean; axisName: string | null;
    items: Array<{ id: string; value: string; priceUsdCents: number; stockStatus: StockStatus; imageId: string | null; imageUrl: string | null; sortOrder: number; isActive: boolean }>;
    representative: { priceUsdCents: number | null; stockStatus: StockStatus; hasAvailableVariant: boolean } | null;
  };
  images?: Array<{ id: string; url: string; alt: { ar: string | null; en: string | null }; sortOrder: number }>;
  attributes?: Array<{
    id: string; definitionId: string; valueId: string;
    name: { ar: string; en: string | null }; value: { ar: string; en: string | null };
    sortOrder: number; createdAt: string; updatedAt: string;
  }>;
  useCaseTags?: Array<{ id: string; slug: string; name: Bilingual }>;
  laptopSpecs?: { processor: string | null; memory: string | null; storage: string | null; display: string | null } | null;
  merchandising?: { isBestSeller: boolean; isNewArrival: boolean; isFeatured: boolean; sortOrder: number };
  updatedAt: string;
};
export type ProductReferences = {
  categories: Array<{ id: string; parentId: string | null; slug: string; nameAr: string; nameEn: string; isActive: boolean }>;
  brands: Array<{ id: string; slug: string; name: string; isActive: boolean }>;
};
export type Pagination = { page: number; limit: number; total: number; totalPages: number };
export type AdminCustomerRequest = {
  id: string; customerName: string; customerPhone: string; note: string | null; adminNotes: string | null;
  productId: string | null; productName: Bilingual; productSku: string; usdPriceCentsSnapshot: number;
  variant: { id: string; axisName: string; value: string } | null;
  usdRateSnapshot: number; sypPriceSnapshot: string; status: CustomerRequestStatus; createdAt: string; updatedAt: string;
};
