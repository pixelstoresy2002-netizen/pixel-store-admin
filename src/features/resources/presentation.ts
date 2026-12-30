import { ApiError } from '@/lib/api';
import type { Language } from '@/types/api';
import type { ResourceKind } from '@/lib/admin-resources';
export const titles: Record<ResourceKind, Record<Language, string>> = {
  categories: { ar: 'الفئات', en: 'Categories' },
  brands: { ar: 'العلامات التجارية', en: 'Brands' },
  'use-case-tags': { ar: 'استخدامات المنتجات', en: 'Product Uses' },
  offers: { ar: 'العروض', en: 'Offers' },
  banners: { ar: 'البانرات', en: 'Banners' },
  services: { ar: 'الخدمات', en: 'Services' },
};
export const organizationTitle = { ar: 'تنظيم المنتجات', en: 'Product Organization' };
export const taxonomyKinds = ['categories', 'brands', 'use-case-tags'] as const;
export const resourceNames: Record<ResourceKind, Record<Language, string>> = {
  categories: { ar: 'فئة', en: 'category' }, brands: { ar: 'علامة تجارية', en: 'brand' },
  'use-case-tags': { ar: 'استخدام منتج', en: 'product use' }, offers: { ar: 'عرض', en: 'offer' },
  banners: { ar: 'بانر', en: 'banner' }, services: { ar: 'خدمة', en: 'service' },
};
export const taxonomyEditNamesAr = { categories: 'الفئة', brands: 'العلامة التجارية', 'use-case-tags': 'استخدام المنتج' };
export function isTaxonomy(kind: ResourceKind): kind is typeof taxonomyKinds[number] {
  return taxonomyKinds.some(section => section === kind);
}
export const offerStates: Record<string, Record<Language, string>> = {
  DISABLED: { ar: 'معطّل', en: 'Disabled' },
  SCHEDULED: { ar: 'مجدول', en: 'Scheduled' },
  ACTIVE: { ar: 'فعّال', en: 'Active' },
  EXPIRED: { ar: 'منتهي', en: 'Expired' },
};
export const errorMessages: Record<string, Record<Language, string>> = {
  BANNER_LIMIT: {
    ar: 'الحدّ الأقصى خمسة بانرات HERO واثنان PROMO، بما فيها غير الفعّالة.',
    en: 'The limit is five HERO and two PROMO banners, including inactive banners.',
  },
  SERVICE_CONFLICT: {
    ar: 'راجع اسم الخدمة لاحتمال تكراره، وحدّث القائمة إذا تغيّر السجل.',
    en: 'Check the service name and reload the list if the record changed.',
  },
  PRODUCT_NOT_FOUND: {
    ar: 'تعذّر العثور على المنتج المرتبط بالعرض. حدّث القائمة وتحقّق من المنتج المحدد.',
    en: 'The linked product was not found. Reload and check the selected product.',
  },
  ADMIN_ORIGIN_DENIED: {
    ar: 'رفض الخادم الحفظ من عنوان لوحة الإدارة الحالي.',
    en: 'The server rejected the current Admin origin.',
  },
  OFFER_OVERLAP: {
    ar: 'تتداخل فترة العرض مع عرض مفعّل آخر؛ راجع التواريخ.',
    en: 'The offer overlaps another enabled offer; review its dates.',
  },
  VARIANT_OFFER_CONFLICT: {
    ar: 'لا يدعم المنتج ذو الخيارات عرضاً على مستوى المنتج.',
    en: 'Variant products cannot use product-level offers.',
  },
  TAXONOMY_CONFLICT: {
    ar: 'تعارض الحفظ. راجع الاسم لاحتمال التكرار، أو حدّث السجل إذا تغيّر منذ فتحه.',
    en: 'The record conflicts with existing data. Check for a duplicate name, or reload if the record has changed.',
  },
  TAXONOMY_NOT_FOUND: {
    ar: 'لم يُعثر على السجل. حدّث القائمة للتحقق من حالته.',
    en: 'The record could not be found. Reload the list to check its status.',
  },
  TAXONOMY_REFERENCED: {
    ar: 'السجل مرتبط ببيانات أخرى ولا يمكن أرشفته حالياً.',
    en: 'The record is referenced and cannot currently be archived.',
  },
  INVALID_MEDIA: { ar: 'اختر صورة جاهزة من مكتبة الوسائط.', en: 'Choose a ready image from the media library.' },
  INVALID_GALLERY: {
    ar: 'تحقق من صور المعرض وملكيتها وترتيبها.',
    en: 'Check gallery images, ownership and order.',
  },
  INVALID_CATEGORY_PARENT: {
    ar: 'اختر فئة أب فعّالة خارج الفئة الحالية وفروعها.',
    en: 'Choose an active parent outside this category and its descendants.',
  },
  INVALID_CATEGORIES: {
    ar: 'تأكد من أن الفئات المحددة ما زالت موجودة وفعّالة.',
    en: 'Check that the selected categories still exist and are active.',
  },
  INVALID_OFFER: {
    ar: 'تحقق من سعر العرض وتواريخه وسعر المنتج الأساسي.',
    en: 'Check the offer price, dates and product base price.',
  },
};

export const reloadCodes = new Set([
  'TAXONOMY_CONFLICT',
  'TAXONOMY_NOT_FOUND',
  'OFFER_CONFLICT',
  'OFFER_NOT_FOUND',
  'BANNER_CONFLICT',
  'BANNER_NOT_FOUND',
  'SERVICE_CONFLICT',
  'SERVICE_NOT_FOUND',
]);

export function apiFeedback(error: ApiError, lang: Language, fallback: string) {
  if (error.code && errorMessages[error.code]) return errorMessages[error.code][lang];
  const ar = lang === 'ar';
  switch (error.status) {
    case 400:
      return ar ? 'تحقّق من القيم المدخلة وأعد المحاولة.' : 'Check the submitted values and try again.';
    case 401:
      return ar ? 'تحتاج إلى تسجيل الدخول مجدداً.' : 'Sign in again to continue.';
    case 403:
      return ar ? 'لا تملك صلاحية تنفيذ هذه العملية.' : 'You do not have permission for this operation.';
    case 404:
      return ar ? 'لم يُعثر على السجل. حدّث القائمة.' : 'Record not found. Reload the list.';
    case 409:
      return ar ? 'تعارض الحفظ. راجع أحدث نسخة من السجل.' : 'Save conflict. Review the latest record.';
    default:
      return fallback;
  }
}
export function resourceCopy(lang: Language) {
  return lang === 'ar'
    ? {
        loading: 'جارٍ التحميل…',
        failed: 'تعذّر تحميل البيانات.',
        empty: 'لا توجد سجلات.',
        retry: 'إعادة المحاولة',
        create: 'إضافة',
        edit: 'تعديل',
        save: 'حفظ',
        saving: 'جارٍ الحفظ…',
        cancel: 'إلغاء',
        error: 'تعذّر الحفظ. تحقق من الحقول والصلاحيات وأعد المحاولة.',
        previous: 'السابق',
        next: 'التالي',
        page: 'الصفحة',
        active: 'فعّال',
        inactive: 'غير فعّال',
        optional: 'اختياري',
        noDestination: 'بدون وجهة',
      }
    : {
        loading: 'Loading…',
        failed: 'Could not load records.',
        empty: 'No records.',
        retry: 'Retry',
        create: 'Add',
        edit: 'Edit',
        save: 'Save',
        saving: 'Saving…',
        cancel: 'Cancel',
        error: 'Could not save. Check the fields and permissions, then try again.',
        previous: 'Previous',
        next: 'Next',
        page: 'Page',
        active: 'Active',
        inactive: 'Inactive',
        optional: 'Optional',
        noDestination: 'No destination',
      };
}
export function resourceBase(kind: ResourceKind) {
  return ['categories', 'brands', 'use-case-tags'].includes(kind) ? '/taxonomy/' + kind : '/' + kind;
}
