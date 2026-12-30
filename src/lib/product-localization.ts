import { ProductEditorError, ProductSaveError, productErrorMessage } from './product-editor.ts';
import type { Language, StockStatus } from '../types/api.ts';

const stockLabels: Record<StockStatus, Record<Language, string>> = {
  IN_STOCK: { ar: 'متوفر', en: 'In stock' }, ON_REQUEST: { ar: 'متاح عند الطلب', en: 'On request' }, OUT_OF_STOCK: { ar: 'غير متوفر', en: 'Out of stock' },
};
export function stockLabel(status: StockStatus, lang: Language): string { return stockLabels[status]?.[lang] ?? status; }

const codes: Record<string, string> = {
  VALIDATION_ERROR: 'رفضت الواجهة بعض بيانات المنتج. تحقق من الحقول المطلوبة والأسعار والمراجع.',
  INVALID_VARIANT: 'رفضت الواجهة قيم الخيارات أو معرّفاتها. حدّث المنتج وتحقق من التكرار.',
  INVALID_VARIANT_IMAGE: 'صورة الخيار لم تعد تابعة للمنتج. حدّث المنتج واختر صورة أخرى.',
  INVALID_ATTRIBUTE: 'تعذّر حفظ المواصفات. تحقق من تكرار الاسم ومن توافق الترجمة مع المواصفة الموجودة.',
  INVALID_TAG: 'راجعي الاختيارات وحدّدي استخدامات فعّالة ومناسبة للفئة.',
  INVALID_REFERENCE: 'الفئة أو العلامة مفقودة أو غير فعّالة. حدّث القائمة واختر مرجعاً فعّالاً.',
  PRODUCT_OFFER_PRICE_CONFLICT: 'يجب أن يكون سعر المنتج أعلى من سعر عرضه المفعّل.',
  GALLERY_VARIANT_CONFLICT: 'هذه الصورة مستخدمة لخيار. عدّل صورة الخيار قبل إزالتها من المعرض.',
  PRODUCT_CONFLICT: 'تغيّر المنتج أو تتعارض بياناته مع سجل موجود. حدّث البيانات قبل إعادة المحاولة.',
  VARIANT_DISABLE_CONFLICT: 'أرشف الخيارات الفعّالة قبل إيقاف خيارات المنتج.',
  VARIANT_OFFER_CONFLICT: 'عطّل عرض المنتج قبل تفعيل الخيارات.',
  VARIANT_PUBLIC_RELEASE_REQUIRED: 'يجب إبقاء المنتج ذا الخيارات مخفياً حتى إتاحة النشر.',
};
const fields: Record<string, string> = { 'Arabic name': 'الاسم بالعربية', 'English name': 'الاسم بالإنجليزية', 'Arabic description': 'الوصف بالعربية', 'English description': 'الوصف بالإنجليزية', Category: 'الفئة', Brand: 'العلامة التجارية', 'Variant value': 'قيمة الخيار', 'Variant axis name': 'اسم الخيار', 'Arabic attribute name': 'تعريف المواصفة بالعربية', 'English attribute name': 'تعريف المواصفة بالإنجليزية', 'Arabic attribute value': 'قيمة المواصفة بالعربية', 'English attribute value': 'قيمة المواصفة بالإنجليزية' };
const messages: Record<string, string> = {
  'The saved specification differs from the draft. Review the product before retrying.': 'المواصفة التي أعادها الخادم تختلف عن المسودة. راجع المنتج قبل إعادة المحاولة.',
  'Apply or cancel the open specification before saving the product.': 'أضف المواصفة المفتوحة أو ألغِ تعديلها قبل حفظ المنتج.',
  'The English translation differs from the saved specification. Check it or leave the English field blank to reuse the saved translation.': 'الترجمة الإنجليزية تختلف عن المواصفة المحفوظة. راجع الترجمة أو اترك الحقل الإنجليزي فارغاً لاستخدام الترجمة المحفوظة.',
  'The specification matches could not be verified. Retry before saving.': 'تعذّر التحقق من المواصفات المطابقة. أعد المحاولة قبل الحفظ.',
  'Creating a product with a gallery in one save is unavailable. Your draft is still here.': 'لا يمكن حالياً إنشاء المنتج ومعرض الصور بحفظ واحد. بقيت اختياراتك في المسودة.',
  'A new gallery image cannot yet be linked to an option in the same save. Your draft is still here.': 'لا يمكن حالياً إضافة صورة جديدة للمعرض وربطها بخيار في نفس الحفظ. بقيت اختياراتك في المسودة.',
  'This specification already has a device field. Edit or clear the existing value first.': 'لهذه المواصفة قيمة في حقول الجهاز. عدّل القيمة الموجودة أو أفرغها أولاً.',
  'Specifications can only be saved on an existing product. Your draft is still here.': 'يمكن حفظ المواصفات بعد إنشاء المنتج فقط. مسودتك ما زالت موجودة.',
  'Enter a USD amount with at most two decimal places.': 'أدخل سعراً بالدولار بمنزلتين عشريتين كحد أقصى.',
  'USD amount must be at most 1,000,000.00.': 'الحد الأقصى للسعر هو 1,000,000.00 دولار.',
  'Invalid stored USD cents.': 'السعر المحفوظ بالدولار غير صالح.',
  'Slug must use lowercase letters, numbers, and single hyphens.': 'يجب أن يتضمن الرابط أحرفاً إنجليزية صغيرة وأرقاماً وشرطات مفردة فقط.',
  'Select a category and brand.': 'اختر فئة وعلامة تجارية.',
  'A product can have at most 100 variant values.': 'يمكن إضافة 100 قيمة خيار كحد أقصى.',
  'New variant products must be created hidden.': 'يجب إنشاء المنتج ذي الخيارات مخفياً أولاً.',
  'An enabled axis needs at least one active value.': 'يحتاج المحور المفعّل إلى قيمة فعّالة واحدة على الأقل.',
  'Archive every active variant before disabling the axis.': 'أرشف جميع الخيارات الفعّالة قبل تعطيل المحور.',
  'Refresh the product to verify its existing variant IDs.': 'حدّث بيانات المنتج للتحقق من معرّفات خياراته الموجودة.',
  'Select a variant image from this product gallery.': 'اختر صورة الخيار من معرض هذا المنتج.',
  'Variant order exceeds the supported range.': 'ترتيب الخيارات خارج النطاق المدعوم.',
  'This API has not released variant editing yet. Refresh after the backend deployment.': 'تعديل الخيارات غير متاح بعد. حدّث الصفحة بعد نشر الواجهة الخلفية.',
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
  'The selected product uses could not be verified.': 'تعذّر التحقق من الاستخدامات المحددة.',
  'Product uses could not be verified.': 'تعذّر التحقق من استخدامات المنتجات.',
  'Product uses changed. Reload the list.': 'تغيّرت استخدامات المنتجات. حدّثي القائمة.',
  'Review the uses unavailable for this category before saving.': 'راجعي الاستخدامات غير المتاحة لهذه الفئة قبل الحفظ.',
  'Create the product before attaching suitable uses.': 'أنشئي المنتج أولاً ثم اربطي الاستخدامات المناسبة.',
  'The product merchandising data could not be verified.': 'تعذّر التحقق من بيانات إبراز المنتج.',
  'The product sort order must be from 0 to 10000.': 'يجب أن يكون ترتيب المنتج بين 0 و10000.',
  'The laptop specifications could not be verified.': 'تعذّر التحقق من مواصفات الحاسوب.',
  'A laptop specification exceeds 200 characters.': 'إحدى مواصفات الحاسوب تتجاوز 200 حرف.',
  'Enter at least one laptop specification.': 'أدخل مواصفة حاسوب واحدة على الأقل.',
  'Atomic variant creation could not be verified for the configured API. Retry when its published contract is available.': 'تعذّر التحقق من دعم إنشاء الخيارات دفعة واحدة في API المتصل. أعد المحاولة عند إتاحة العقد المنشور.',
  'Initial variants cannot include IDs or images.': 'لا يمكن تضمين معرّفات أو صور للخيارات عند الإنشاء.',
  'Visibility, condition and product stock can only be changed after creation.': 'يمكن تغيير الظهور والحالة وتوفر المنتج بعد إنشائه.',
  'Initial variant creation cannot set the product condition. Change it after creation.': 'لا يمكن تحديد حالة المنتج عند إنشائه بخيارات. عدّلها بعد الإنشاء.',
};

export function localizedProductError(error: unknown, lang: Language): string {
  const save = error instanceof ProductSaveError ? error : undefined;
  const reason = save ? save.reason : error;
  if (reason instanceof Error && reason.message === 'Attribute editing is unavailable until the configured API deployment is verified to preserve existing extraSpecs.') return lang === 'ar' ? 'تعذّر حفظ المواصفات بأمان. احتفظ بالمسودة وأعد المحاولة لاحقاً.' : 'Specifications could not be saved safely. Keep your draft and try again later.';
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
