import type { Language } from '@/types/api';
export function mediaCopy(lang: Language) {
  return lang === 'ar'
    ? {
        title: 'الوسائط',
        note: 'يمكن إرفاق الصور بعد اكتمال الرفع. راجع الصور التي ما زالت قيد المعالجة.',
        file: 'صورة JPEG أو PNG أو WebP، بحد أقصى 3 MiB',
        upload: 'رفع الصورة',
        uploading: 'جارٍ الرفع…',
        loading: 'جارٍ تحميل الوسائط…',
        retry: 'إعادة تحميل القائمة',
        empty: 'لا توجد ملفات.',
        open: 'فتح الصورة',
        previous: 'السابق',
        next: 'التالي',
        page: 'الصفحة',
      }
    : {
        title: 'Managed media',
        note: 'Images can be attached after upload completes. Review any images still processing.',
        file: 'JPEG, PNG or WebP image, up to 3 MiB',
        upload: 'Upload image',
        uploading: 'Uploading…',
        loading: 'Loading media…',
        retry: 'Reload list',
        empty: 'No files.',
        open: 'Open image',
        previous: 'Previous',
        next: 'Next',
        page: 'Page',
      };
}
