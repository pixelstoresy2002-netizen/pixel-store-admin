import { ApiError } from './api.ts';
import type { Language } from '../types/api.ts';

export function uploadMessage(error: unknown, lang: Language) {
  const messages: Record<string, [string, string]> = {
    GALLERY_FULL: ['اختر صوراً ضمن الأماكن المتبقية في المعرض.', 'Choose only as many images as there are spaces left.'],
    GALLERY_DUPLICATE: ['هذه الصورة محددة بالفعل.', 'This image is already selected.'],
    GALLERY_UNVERIFIED: ['تعذّر تأكيد جاهزية الصورة. راجع المكتبة قبل إعادة المحاولة.', 'Image availability could not be confirmed. Check the library before retrying.'],
    MEDIA_UPLOAD_PENDING: [
      'الرفع معلّق. اطلب مراجعة العملية قبل إعادة المحاولة.',
      'The upload is pending. Request reconciliation before retrying.',
    ],
    MEDIA_IDEMPOTENCY_CONFLICT: [
      'مفتاح الرفع مرتبط بملف آخر. راجع العملية مع المسؤول.',
      'This key is associated with another file. Ask the owner to review the upload.',
    ],
    ADMIN_MEDIA_UNAVAILABLE: [
      'تعذّرت معالجة الرفع. احتفظ بالملف وأعد المحاولة بنفس المفتاح.',
      'The media service is unavailable. Keep the file and retry with the same key.',
    ],
    MEDIA_NOT_CONFIGURED: [
      'إعداد خدمة الرفع على الخادم غير مكتمل.',
      'The backend upload service is not configured.',
    ],
    MEDIA_TOO_LARGE: ['الحد الأقصى لحجم الملف 3 MiB.', 'The file exceeds the 3 MiB limit.'],
    UNSUPPORTED_MEDIA_TYPE: ['اختر صورة بصيغة JPEG أو PNG أو WebP.', 'Choose a JPEG, PNG or WebP image.'],
    INVALID_IMAGE: [
      'تعذّر التحقق من محتوى الصورة. اختر ملفاً صالحاً.',
      'The image content is invalid. Choose a valid file.',
    ],
    VALIDATION_ERROR: [
      'رفض الخادم بيانات الرفع. راجع الملف قبل المحاولة.',
      'The backend rejected the upload. Check the file before retrying.',
    ],
    'Select a JPEG, PNG or WebP image up to 3 MiB.': [
      'اختر صورة JPEG أو PNG أو WebP بحجم لا يتجاوز 3 MiB.',
      'Select a JPEG, PNG or WebP image up to 3 MiB.',
    ],
    'The image signature does not match its type.': [
      'توقيع الملف لا يطابق نوع الصورة.',
      'The file signature does not match its image type.',
    ],
    'API version is not verified': [
      'تعذّر بدء الرفع بأمان. أعد المحاولة لاحقاً.',
      'The upload could not start safely. Try again later.',
    ],
  };
  const code = error instanceof ApiError ? error.code : typeof error === 'string' ? error : undefined;
  if (error instanceof ApiError && error.status === 403)
    return lang === 'ar'
      ? 'رفض الخادم صلاحية الرفع أو مصدر الطلب.'
      : 'Upload access or the Admin origin was denied.';
  const detail = messages[code ?? (error instanceof Error ? error.message : '')];
  return (
    detail?.[lang === 'ar' ? 0 : 1] ??
    (lang === 'ar'
      ? 'تعذّر تأكيد الرفع. عند إعادة المحاولة استخدم الملف نفسه ونفس مفتاح الرفع.'
      : 'Could not confirm the upload. Retry with the same file and upload key.')
  );
}
