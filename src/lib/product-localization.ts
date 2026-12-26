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
const fields: Record<string, string> = { 'Arabic name': 'الاسم بالعربية', 'English name': 'الاسم بالإنجليزية', 'Arabic description': 'الوصف بالعربية', 'English description': 'الوصف بالإنجليزية', Slug: 'الرابط', SKU: 'SKU', Category: 'الفئة', Brand: 'العلامة التجارية', 'Variant value': 'قيمة الخيار', 'Variant axis name': 'اسم محور الخيارات', 'Arabic attribute name': 'تعريف المواصفة بالعربية', 'English attribute name': 'تعريف المواصفة بالإنجليزية', 'Arabic attribute value': 'قيمة المواصفة بالعربية', 'English attribute value': 'قيمة المواصفة بالإنجليزية' };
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
  'Attribute editing is unavailable until the configured API deployment is verified to preserve existing extraSpecs.': 'تعديل المواصفات غير متاح حتى يتم التحقق من حفاظ نسخة API المتصلة على extraSpecs الحالية.',
  'A product can have at most 40 structured attributes.': 'يمكن إضافة 40 مواصفة منظمة كحد أقصى.',
  'Select a valid attribute definition and value.': 'اختر تعريف مواصفة وقيمة صالحين.',
  'Each attribute definition can be used only once.': 'يمكن استخدام كل تعريف مواصفة مرة واحدة فقط.',
  'Existing canonical labels cannot be edited. Remove the association and select another value.': 'لا يمكن تعديل الأسماء المعتمدة. أزل الارتباط واختر قيمة أخرى.',
  'An attribute association ID is duplicated or no longer belongs to this product. Refresh before saving.': 'معرّف ارتباط المواصفة مكرر أو لم يعد تابعاً للمنتج. حدّث البيانات قبل الحفظ.',
  'Attribute reference IDs changed. Refresh before saving.': 'تغيّرت معرّفات مراجع المواصفة. حدّث البيانات قبل الحفظ.',
  'Existing associations must retain their reference IDs.': 'يجب الحفاظ على معرّفات مراجع الارتباطات الموجودة.',
  'The API returned incomplete attribute IDs or labels. Refresh before editing attributes.': 'أعادت الواجهة معرّفات أو أسماء مواصفات ناقصة. حدّث البيانات قبل التعديل.',
  'The API did not return structured attributes. Attribute editing is unavailable until that contract is deployed.': 'لم تُرجع الواجهة المواصفات المنظمة، لذلك لا يمكن تعديلها حتى إتاحة العقد.',
  'The configured API release could not be verified.': 'تعذّر التحقق من إصدار API المتصل، ولم يتم إرسال التعديل.',
  'Product price cannot be changed while variants are enabled.': 'لا يمكن تعديل سعر المنتج أثناء تفعيل الخيارات؛ عدّل أسعار قيم الخيارات.',
  'The existing gallery could not be verified.': 'تعذّر التحقق من صور المعرض الموجودة.',
  'A gallery can have at most five images.': 'يمكن إضافة خمس صور للمعرض كحد أقصى.',
  'Select an existing image or READY media.': 'اختر صورة موجودة أو ملف وسائط جاهزاً.',
  'Invalid or duplicate gallery image.': 'صورة المعرض غير صالحة أو مكررة.',
  'Image alt text is too long.': 'النص البديل للصورة طويل جداً.',
  'A variant still uses an image removed from the gallery.': 'أحد الخيارات ما زال يستخدم صورة أزلتها من المعرض.',
  'The product tag associations could not be verified.': 'تعذّر التحقق من ارتباطات وسوم المنتج.',
  'The product merchandising data could not be verified.': 'تعذّر التحقق من بيانات إبراز المنتج.',
  'The product sort order must be from 0 to 10000.': 'يجب أن يكون ترتيب المنتج بين 0 و10000.',
  'The laptop specifications could not be verified.': 'تعذّر التحقق من مواصفات الحاسوب.',
  'A laptop specification exceeds 200 characters.': 'إحدى مواصفات الحاسوب تتجاوز 200 حرف.',
  'Enter at least one laptop specification.': 'أدخل مواصفة حاسوب واحدة على الأقل.',
  'Atomic variant creation could not be verified for the configured API. Retry when its published contract is available.': 'تعذّر التحقق من دعم إنشاء الخيارات دفعة واحدة في API المتصل. أعد المحاولة عند إتاحة العقد المنشور.',
  'Initial variants cannot include IDs or images.': 'لا يمكن تضمين معرّفات أو صور للخيارات عند الإنشاء.',
  'Initial variant creation cannot set the product condition. Change it after creation.': 'لا يمكن تحديد حالة المنتج عند إنشائه بخيارات. عدّلها بعد الإنشاء.',
};

export function localizedProductError(error: unknown, lang: Language): string {
  const save = error instanceof ProductSaveError ? error : undefined;
  const reason = save ? save.reason : error;
  if (lang === 'en') return `${save?.created ? 'Product created, but remaining changes were not saved. ' : ''}${productErrorMessage(reason)}`;
  const details = reason instanceof Error ? reason as Error & { code?: string; requestId?: string } : undefined;
  let message = details?.code ? codes[details.code] : undefined;
  if (!message && details?.message) message = messages[details.message];
  if (!message && details instanceof ProductEditorError) {
    message = messages[details.message];
    const required = details.message.match(/^(.+) is required \(maximum (\d+) characters\)\.$/);
    const maximum = details.message.match(/^(.+) must be at most (\d+) characters\.$/);
    if (required) message = `${fields[required[1]] ?? required[1]} مطلوب (الحد الأقصى ${required[2]} حرفاً).`;
    if (maximum) message = `الحد الأقصى لـ ${fields[maximum[1]] ?? maximum[1]} هو ${maximum[2]} حرفاً.`;
    const duplicate = details.message.match(/^Duplicate variant value: (.+)\. Archived values must also be unique\.$/);
    if (duplicate) message = `قيمة الخيار مكررة: ${duplicate[1]}. يجب أن تكون القيم المؤرشفة فريدة أيضاً.`;
    const duplicateAttribute = details.message.match(/^Duplicate attribute name: (.+)\. Each product can use a definition once\.$/);
    if (duplicateAttribute) message = `اسم المواصفة مكرر: ${duplicateAttribute[1]}. يمكن استخدام كل تعريف مرة واحدة.`;
  }
  if (!message && details?.message === 'The API could not be reached.') message = 'تعذّر الاتصال بالواجهة. تحقق من الاتصال وأعد المحاولة.';
  if (!message && details?.message === 'The API returned an invalid response.') message = 'أرجعت الواجهة استجابة غير صالحة. أعد المحاولة.';
  if (!message) message = details?.message ? `تعذّر إكمال طلب المنتج${details.code ? ` (${details.code})` : ''}: ${details.message}` : 'تعذّر إكمال طلب المنتج. أعد المحاولة أو حدّث الصفحة.';
  return `${save?.created ? 'تم إنشاء المنتج، لكن لم تُحفظ التغييرات المتبقية. ' : ''}${message}${details?.requestId ? ` · معرّف الطلب: ${details.requestId}` : ''}`;
}
