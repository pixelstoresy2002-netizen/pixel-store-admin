import type { CustomerRequestStatus, Language } from '@/types/api';
import { ApiError } from '@/lib/api';
export const labels: Record<CustomerRequestStatus, Record<Language, string>> = {
  NEW: { ar: 'جديد', en: 'New' },
  CONTACTED: { ar: 'تم التواصل', en: 'Contacted' },
  IN_PROGRESS: { ar: 'قيد المعالجة', en: 'In progress' },
  COMPLETED: { ar: 'مكتمل', en: 'Completed' },
  CANCELLED: { ar: 'ملغى', en: 'Cancelled' },
};
export const copy = {
  ar: {
    title: 'طلبات العملاء',
    search: 'البحث في الطلبات',
    filter: 'الحالة',
    all: 'كل الحالات',
    loading: 'جارٍ تحميل الطلبات…',
    empty: 'لا توجد طلبات مطابقة.',
    retry: 'إعادة المحاولة',
    notes: 'ملاحظات داخلية',
    save: 'حفظ التغييرات',
    saving: 'جارٍ الحفظ…',
    cancel: 'تجاهل التغييرات',
    unsaved: 'احفظ التغييرات أو تجاهلها قبل تعديل طلب آخر أو الانتقال بين الصفحات.',
    previous: 'الصفحة السابقة',
    next: 'الصفحة التالية',
    reload: 'تجاهل المسودة وتحديث القائمة',
    conflict: 'تغيّر الطلب. احتفظ بملاحظاتك ثم حدّث القائمة قبل إعادة المحاولة.',
    tooLong: 'الملاحظات الداخلية لا تتجاوز 2000 حرف.',
    forbidden: 'ليس لديك صلاحية لهذه العملية أو أن مصدر الطلب غير مسموح.',
    invalid: 'رفضت الواجهة البيانات. تحقق من الحالة والملاحظات.',
    failed: 'تعذّر تحميل الطلب أو حفظه. أعد المحاولة.',
    requestId: 'معرّف الطلب',
  },
  en: {
    title: 'Customer requests',
    search: 'Search requests',
    filter: 'Status',
    all: 'All statuses',
    loading: 'Loading requests…',
    empty: 'No requests match these filters.',
    retry: 'Retry',
    notes: 'Internal notes',
    save: 'Save changes',
    saving: 'Saving…',
    cancel: 'Discard changes',
    unsaved: 'Save or discard changes before editing another request or changing pages.',
    previous: 'Previous page',
    next: 'Next page',
    reload: 'Discard draft and refresh list',
    conflict: 'The request changed. Keep a copy of your notes, then refresh the list before retrying.',
    tooLong: 'Internal notes must be at most 2,000 characters.',
    forbidden: 'You do not have permission for this operation, or the request origin is not allowed.',
    invalid: 'The API rejected the fields. Check the status and notes.',
    failed: 'Could not load or save the request. Try again.',
    requestId: 'Request ID',
  },
} as const;

export function errorText(reason: unknown, lang: Language): string {
  const t = copy[lang];
  if (reason instanceof Error && reason.message === 'NOTES_TOO_LONG') return t.tooLong;
  if (reason instanceof Error && reason.message === 'UNVERIFIED_RELEASE')
    return lang === 'ar'
      ? 'تعذّر التحقق من إصدار الخادم. بقيت تغييرات الطلب محفوظة في المسودة.'
      : 'Could not verify the API release. Your request changes are still in the draft.';
  if (reason instanceof ApiError) {
    let message: string = t.failed;
    if (reason.status === 401) message = lang === 'ar' ? 'سجّل الدخول مجدداً.' : 'Sign in again.';
    else if (reason.status === 403) message = t.forbidden;
    else if (reason.status === 409) message = t.conflict;
    else if (reason.status === 400) message = t.invalid;
    else if (reason.status === 404)
      message =
        lang === 'ar' ? 'تعذّر العثور على الطلب. حدّث القائمة.' : 'Request not found. Reload the list.';
    else if (reason.code === 'UNCONFIRMED_SAVE')
      message =
        lang === 'ar'
          ? 'لم يتأكد الحفظ. راجع القائمة قبل المحاولة مجدداً.'
          : 'Save could not be confirmed. Reload before retrying.';
    return `${message}${reason.requestId ? ` · ${t.requestId}: ${reason.requestId}` : ''}`;
  }
  return t.failed;
}
