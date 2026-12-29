'use client';

import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { ApiError } from '@/lib/api';
import {
  fetchAdminSettings,
  saveAdminSettings,
  settingsDraft,
  settingFields,
  SettingsValidationError,
  type AdminSettings,
  type SettingField,
  type SettingsDraft,
} from '@/lib/admin-settings';
import { useDashboard } from '@/providers/dashboard';
import { useManagementRoute } from '@/hooks/use-management-route';
import { EditorBack } from '@/components/EditorBack';
import Link from 'next/link';
import type { Language } from '@/types/api';

const labels: Record<SettingField, Record<Language, string>> = {
  storeNameAr: { ar: 'اسم المتجر بالعربية', en: 'Store name (Arabic)' },
  storeNameEn: { ar: 'اسم المتجر بالإنجليزية', en: 'Store name (English)' },
  storeDescriptionAr: { ar: 'الوصف بالعربية', en: 'Description (Arabic)' },
  storeDescriptionEn: { ar: 'الوصف بالإنجليزية', en: 'Description (English)' },
  usdToSypRate: { ar: 'سعر الدولار بالليرة', en: 'USD to SYP rate' },
  phone: { ar: 'الهاتف', en: 'Phone' },
  whatsapp: { ar: 'واتساب', en: 'WhatsApp' },
  email: { ar: 'البريد الإلكتروني', en: 'Email' },
  addressAr: { ar: 'العنوان بالعربية', en: 'Address (Arabic)' },
  addressEn: { ar: 'العنوان بالإنجليزية', en: 'Address (English)' },
  facebook: { ar: 'فيسبوك', en: 'Facebook' },
  instagram: { ar: 'إنستغرام', en: 'Instagram' },
};

export default function Settings({ edit = false }: { edit?: boolean }) {
  const { lang, setDirty: onDirtyChange, setBusy } = useDashboard();
  const route = useManagementRoute('/settings');
  useEffect(
    () => () => {
      onDirtyChange(false);
      setBusy(false);
    },
    [onDirtyChange, setBusy],
  );
  const titleId = useId();
  const errorId = useId();
  const [item, setItem] = useState<AdminSettings | null>(null);
  const [draft, setDraft] = useState<SettingsDraft | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const savingRef = useRef(false);
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const sequence = useRef(0);
  const load = useCallback(async (signal?: AbortSignal) => {
    const request = ++sequence.current;
    setLoading(true);
    setError(null);
    setLoadFailed(false);
    try {
      const result = await fetchAdminSettings(signal);
      if (signal?.aborted || request !== sequence.current) return false;
      setItem(result);
      setDraft(settingsDraft(result));
      setNeedsRefresh(false);
      return true;
    } catch (reason) {
      if (!signal?.aborted && request === sequence.current) {
        setLoadFailed(true);
        setError(reason);
      }
      return false;
    } finally {
      if (!signal?.aborted && request === sequence.current) setLoading(false);
    }
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => void load(controller.signal), 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [load]);
  const dirty = Boolean(item && draft && JSON.stringify(draft) !== JSON.stringify(settingsDraft(item)));
  function update(field: SettingField, value: string) {
    if (!draft || !item || savingRef.current || needsRefresh) return;
    const next = { ...draft, [field]: value };
    setDraft(next);
    setError(null);
    onDirtyChange(JSON.stringify(next) !== JSON.stringify(settingsDraft(item)));
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    if (!item || !draft || !dirty || savingRef.current || needsRefresh) return;
    savingRef.current = true;
    setBusy(true);
    setSaving(true);
    setError(null);
    try {
      const result = await saveAdminSettings(item, draft);
      setItem(result);
      setDraft(settingsDraft(result));
      onDirtyChange(false);
      route.finish();
    } catch (reason) {
      setNeedsRefresh(
        reason instanceof ApiError &&
          (reason.status < 400 || reason.status >= 500 || [404, 409].includes(reason.status)),
      );
      setError(reason ?? new Error('Unknown error'));
      savingRef.current = false;
      setBusy(false);
      setSaving(false);
    }
  }
  const t =
    lang === 'ar'
      ? {
          title: 'إعدادات المتجر',
          loading: 'جارٍ تحميل الإعدادات…',
          failed: 'تعذّر تحميل الإعدادات أو حفظها. تحقق من الحقول والصلاحيات وأعد المحاولة.',
          conflict: 'تغيّرت الإعدادات على الخادم. احتفظ بالمسودة وحدّث البيانات قبل المحاولة.',
          retry: 'إعادة المحاولة',
          save: 'حفظ التغييرات',
          saving: 'جارٍ الحفظ…',
          discard: 'تجاهل التغييرات',
          note: 'السجلات التاريخية تحتفظ بلقطات العملة وقت الطلب.',
        }
      : {
          title: 'Store settings',
          loading: 'Loading settings…',
          failed: 'Could not load or save settings. Check the fields and permissions, then try again.',
          conflict: 'Settings changed on the server. Keep your draft and refresh before retrying.',
          retry: 'Retry',
          save: 'Save changes',
          saving: 'Saving…',
          discard: 'Discard changes',
          note: 'Historical requests retain their currency snapshots.',
        };
  const ar = lang === 'ar';
  const invalidField = error instanceof SettingsValidationError ? error.field : undefined;
  let message = t.failed as string;
  if (invalidField)
    message = ar
      ? 'تحقّق من الحقل «' + labels[invalidField].ar + '».'
      : 'Check the field “' + labels[invalidField].en + '”.';
  else if (error instanceof ApiError) {
    if (error.status === 404)
      message = ar ? 'سجل إعدادات المتجر غير موجود.' : 'No store settings record exists.';
    else if (error.status === 409)
      message = loadFailed
        ? ar
          ? 'يوجد أكثر من سجل إعدادات. راجع مسؤول الخادم.'
          : 'Multiple settings records exist. Contact the backend owner.'
        : t.conflict;
    else if (error.status === 403)
      message = ar
        ? 'صلاحية الإدارة أو عنوان لوحة التحكم لا يسمح بهذه العملية.'
        : 'Check Admin access and the allowed Admin origin.';
    else if (error.status === 401) message = ar ? 'سجّل الدخول مجدداً.' : 'Sign in again.';
    else if (error.status === 400)
      message = ar
        ? 'رفض الخادم القيم المدخلة. راجع الحقول.'
        : 'The server rejected the submitted values. Review the fields.';
    else if (needsRefresh && !loadFailed)
      message = ar
        ? 'تعذّر تأكيد الحفظ. راجع الإعدادات المحفوظة قبل المحاولة.'
        : 'Save could not be confirmed. Reload settings before retrying.';
  }
  return (
    <section dir={lang === 'ar' ? 'rtl' : 'ltr'} className="space-y-4 text-start">
      {edit && <EditorBack href={route.back} />}
      <h1 id={titleId} className="text-2xl font-black">
        {edit ? (ar ? 'تعديل إعدادات المتجر' : 'Edit store settings') : t.title}
      </h1>
      <p role="note" className="text-sm text-slate-600">
        {t.note}
      </p>
      {loading ? (
        <p role="status">{t.loading}</p>
      ) : (
        <>
          {Boolean(error) && (
            <div
              id={errorId}
              role="alert"
              className="rounded border border-rose-200 bg-rose-50 p-3 text-rose-800"
            >
              {message}{' '}
              {error instanceof ApiError && error.requestId && <span dir="ltr">({error.requestId})</span>}{' '}
              {!item && (
                <button type="button" onClick={() => void load()} className="font-bold underline">
                  {t.retry}
                </button>
              )}
            </div>
          )}
          {item && !edit && (
            <>
              <dl className="grid gap-3 sm:grid-cols-2">
                {settingFields.map((field) => (
                  <div key={field}>
                    <dt className="font-bold">{labels[field][lang]}</dt>
                    <dd dir="auto">{item[field] ?? '—'}</dd>
                  </div>
                ))}
              </dl>
              <Link href="/settings/edit" prefetch={false} className="font-bold underline">
                {ar ? 'تعديل' : 'Edit settings'}
              </Link>
            </>
          )}
          {edit && item && draft && (
            <form
              aria-labelledby={titleId}
              aria-describedby={error ? errorId : undefined}
              aria-busy={saving}
              onSubmit={save}
              className="space-y-4"
            >
              <fieldset
                disabled={saving || needsRefresh}
                aria-busy={saving}
                className="grid gap-3 border-0 p-0 sm:grid-cols-2"
              >
                {settingFields.map((field) => (
                  <label key={field} className="text-sm font-semibold">
                    {labels[field][lang]}
                    {field.startsWith('storeDescription') || field.startsWith('address') ? (
                      <textarea
                        dir={field.endsWith('Ar') ? 'rtl' : 'ltr'}
                        rows={2}
                        aria-invalid={invalidField === field || undefined}
                        aria-describedby={invalidField === field ? errorId : undefined}
                        value={draft[field]}
                        onChange={(event) => update(field, event.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-normal"
                      />
                    ) : (
                      <input
                        aria-invalid={invalidField === field || undefined}
                        aria-describedby={invalidField === field ? errorId : undefined}
                        dir={field.endsWith('Ar') ? 'rtl' : 'ltr'}
                        type={field === 'email' ? 'email' : 'text'}
                        inputMode={field === 'usdToSypRate' ? 'numeric' : undefined}
                        value={draft[field]}
                        onChange={(event) => update(field, event.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-normal"
                      />
                    )}
                  </label>
                ))}
              </fieldset>
              <div className="flex gap-2">
                <button
                  disabled={!dirty || saving || needsRefresh}
                  className="rounded-lg bg-[#111318] px-4 py-2 font-bold text-white disabled:opacity-50"
                >
                  {saving ? t.saving : t.save}
                </button>
                <button
                  type="button"
                  disabled={!dirty || saving}
                  onClick={async () => {
                    if (needsRefresh) {
                      if (await load()) onDirtyChange(false);
                    } else {
                      setDraft(settingsDraft(item));
                      setError(null);
                      onDirtyChange(false);
                    }
                  }}
                  className="rounded-lg border px-4 py-2 disabled:opacity-50"
                >
                  {needsRefresh
                    ? ar
                      ? 'تجاهل المسودة وتحديث الإعدادات'
                      : 'Discard draft and reload settings'
                    : t.discard}
                </button>
              </div>
            </form>
          )}
        </>
      )}
    </section>
  );
}
