export type Language = 'ar' | 'en';
export type ProductCondition = 'NEW' | 'USED';
export type StockStatus = 'IN_STOCK' | 'OUT_OF_STOCK' | 'ON_REQUEST';
export type CustomerRequestStatus = 'NEW' | 'CONTACTED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
export type Bilingual = { ar: string; en: string };

export type AdminProduct = {
  id: string; sku: string; slug: string; name: Bilingual; description: Bilingual;
  category: { id: string; slug: string; name: Bilingual };
  brand: { id: string; slug: string; name: string };
  condition: ProductCondition; isActive: boolean; stockStatus: StockStatus; priceUsdCents: number;
  updatedAt: string;
};
export type ProductReferences = {
  categories: Array<{ id: string; parentId: string | null; slug: string; nameAr: string; nameEn: string }>;
  brands: Array<{ id: string; slug: string; name: string }>;
};
export type Pagination = { page: number; limit: number; total: number; totalPages: number };
export type AdminCustomerRequest = {
  id: string; customerName: string; customerPhone: string; note: string | null; adminNotes: string | null;
  productId: string | null; productName: Bilingual; productSku: string; usdPriceCentsSnapshot: number;
  usdRateSnapshot: number; sypPriceSnapshot: string; status: CustomerRequestStatus; createdAt: string; updatedAt: string;
};
