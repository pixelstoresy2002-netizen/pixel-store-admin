import { ProductEditorError, ProductSaveError, productErrorMessage } from './product-editor.ts';
import type { Language, StockStatus } from '../types/api.ts';

const stockLabels: Record<StockStatus, Record<Language, string>> = {
  IN_STOCK: { ar: 'متوفر', en: 'In stock' }, ON_REQUEST: { ar: 'حسب الطلب', en: 'On request' }, OUT_OF_STOCK: { ar: 'غير متوفر', en: 'Out of stock' },
};
export function stockLabel(status: StockStatus, lang: Language): string { return stockLabels[status]?.[lang] ?? status; }

const codes: Record<string, string> = {
  VALIDATION_ERROR: 'رفضت الواجهة بعض بيانات المنتج. تحقق من الحقول المطلوبة والأسعار والمراجع.',
  INVALID_VARIANT: 'رفضت الواجهة قيم الخيارات أو معرّفاتها. حدّث المنتج وتحقق من التكرار.',
  INVALID_VARIANT_IMAGE: 'صورة الخيار لم تعد تابعة للمنتج. حدّث المنتج واختر صورة أخرى.',
  INVALID_ATTRIBUTE: 'رفضت الواجهة المواصفات. حدّث المنتج وراجع الخطأ قبل إعادة المحاولة.',
  INVALID_REFERENCE: 'الفئة أو العلامة مفقودة أو غير فعّالة. حدّث القائمة واختر مرجعاً فعّالاً.',
  PRODUCT_CONFLICT: 'تغيّر المنتج أو أن SKU أو الرابط مستخدم مسبقاً. حدّث البيانات قبل إعادة المحاولة.',
  VARIANT_DISABLE_CONFLICT: 'أرشف جميع الخيارات الفعّالة قبل تعطيل المحور.',
  VARIANT_OFFER_CONFLICT: 'عطّل عرض المنتج قبل تفعيل الخيارات.',
  VARIANT_PUBLIC_RELEASE_REQUIRED: 'يجب إبقاء المنتج ذا الخيارات مخفياً حتى إتاحة النشر.',
};
const fields: Record<string, string> = { 'Arabic name': 'الاسم بالعربية', 'English name': 'الاسم بالإنجليزية', 'Arabic description': 'الوصف بالعربية', 'English description': 'الوصف بالإنجليزية', Slug: 'الرابط', SKU: 'SKU', Category: 'الفئة', Brand: 'العلامة التجارية', 'Variant value': 'قيمة الخيار', 'Variant axis name': 'اسم محور الخيارات' };
const messages: Record<string, string> = {
  'Enter a USD amount with at most two decimal places.': 'أدخل سعراً بالدولار بمنزلتين عشريتين كحد أقصى.',
  'USD amount must be at most 1,000,000.00.': 'الحد الأقصى للسعر هو 1,000,000.00 دولار.',
  'Invalid stored USD cents.': 'السعر المحفوظ بالدولار غير صالح.',
  'Slug must use lowercase letters, numbers, and single hyphens.': 'يجب أن يتضمن الرابط أحرفاً إنجليزية صغيرة وأرقاماً وشرطات مفردة فقط.',
  'SKU must start with a letter or number and use only letters, numbers, hyphens, or underscores.': 'يجب أن يبدأ SKU بحرف أو رقم وأن يتضمن أحرفاً وأرقاماً وشرطات فقط.',
  'Select a category and brand.': 'اختر فئة وعلامة تجارية.',
  'An existing SKU cannot be cleared. Leave its value unchanged or enter a valid replacement.': 'لا يمكن مسح SKU الحالي. اتركه كما هو أو أدخل بديلاً صالحاً.',
  'A product can have at most 100 variant values.': 'يمكن إضافة 100 قيمة خيار كحد أقصى.',
  'Hide the product before enabling variants. Publication is unavailable until the backend release.': 'أخفِ المنتج قبل تفعيل الخيارات. النشر غير متاح حتى إصدار الواجهة الخلفية.',
  'An enabled axis needs at least one active value.': 'يحتاج المحور المفعّل إلى قيمة فعّالة واحدة على الأقل.',
  'Archive every active variant before disabling the axis.': 'أرشف جميع الخيارات الفعّالة قبل تعطيل المحور.',
  'Variant order exceeds the supported range.': 'ترتيب الخيارات خارج النطاق المدعوم.',
  'Variant-enabled products cannot be published until the backend release.': 'لا يمكن نشر المنتجات ذات الخيارات حتى إصدار الواجهة الخلفية.',
  'Save the archived and disabled variants while hidden. Publish the simple product in a separate save.': 'احفظ الخيارات المؤرشفة والمعطّلة والمنتج مخفي، ثم انشر المنتج البسيط بحفظ منفصل.',
  'This API has not released variant editing yet. Refresh after the backend deployment.': 'تعديل الخيارات غير متاح بعد. حدّث الصفحة بعد نشر الواجهة الخلفية.',
  'The API has not released variant editing yet. The basic product was saved and hidden; retry variant setup after deployment.': 'تعديل الخيارات غير متاح بعد. حُفظ المنتج الأساسي وأُخفي؛ أعد المحاولة بعد نشر الواجهة الخلفية.',
  'Create the basic product first. Structured attributes are supported only by a later product PATCH.': 'أنشئ المنتج الأساسي أولاً؛ لا يمكن إضافة المواصفات عند الإنشاء.',
  'Attribute editing is unavailable until the API documents shared-record resolution and preservation of existing extraSpecs.': 'تعديل المواصفات غير متاح حتى توضيح معالجة السجلات المشتركة والحفاظ على extraSpecs.',
  'Creating a new product with variants is unavailable. The API creates products visible by default and cannot create a hidden variant product in one request. Create a simple product, or edit an existing hidden product.': 'إنشاء منتج جديد بخيارات غير متاح. أنشئ منتجاً بسيطاً أو عدّل منتجاً مخفياً موجوداً.',
};

export function localizedProductError(error: unknown, lang: Language): string {
  const save = error instanceof ProductSaveError ? error : undefined;
  const reason = save ? save.reason : error;
  if (lang === 'en') return `${save?.created ? 'Product created, but remaining changes were not saved. ' : ''}${productErrorMessage(reason)}`;
  const details = reason instanceof Error ? reason as Error & { code?: string; requestId?: string } : undefined;
  let message = details?.code ? codes[details.code] : undefined;
  if (!message && details instanceof ProductEditorError) {
    message = messages[details.message];
    const required = details.message.match(/^(.+) is required \(maximum (\d+) characters\)\.$/);
    const maximum = details.message.match(/^(.+) must be at most (\d+) characters\.$/);
    if (required) message = `${fields[required[1]] ?? required[1]} مطلوب (الحد الأقصى ${required[2]} حرفاً).`;
    if (maximum) message = `الحد الأقصى لـ ${fields[maximum[1]] ?? maximum[1]} هو ${maximum[2]} حرفاً.`;
    const duplicate = details.message.match(/^Duplicate variant value: (.+)\. Archived values must also be unique\.$/);
    if (duplicate) message = `قيمة الخيار مكررة: ${duplicate[1]}. يجب أن تكون القيم المؤرشفة فريدة أيضاً.`;
  }
  if (!message && details?.message === 'The API could not be reached.') message = 'تعذّر الاتصال بالواجهة. تحقق من الاتصال وأعد المحاولة.';
  if (!message && details?.message === 'The API returned an invalid response.') message = 'أرجعت الواجهة استجابة غير صالحة. أعد المحاولة.';
  if (!message) message = details?.message ? `تعذّر إكمال طلب المنتج${details.code ? ` (${details.code})` : ''}: ${details.message}` : 'تعذّر إكمال طلب المنتج. أعد المحاولة أو حدّث الصفحة.';
  return `${save?.created ? 'تم إنشاء المنتج، لكن لم تُحفظ التغييرات المتبقية. ' : ''}${message}${details?.requestId ? ` · معرّف الطلب: ${details.requestId}` : ''}`;
}
