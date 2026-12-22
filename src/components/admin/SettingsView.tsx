'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '@/lib/api';
import type { Bilingual, Language } from '@/types/api';

type PublicSettings = { storeName: Bilingual; storeDescription: Bilingual; usdToSypRate: number; contact: { phone: string | null; whatsapp: string | null; email: string | null; address: Bilingual; facebook: string | null; instagram: string | null } };
const copy = {
  ar: { title: 'الإعدادات', note: 'هذه الإعدادات العامة المنشورة للقراءة فقط. تعديل الإعدادات غير متاح عبر API الإدارة حالياً.', loading: 'جارٍ تحميل الإعدادات…', error: 'تعذّر تحميل الإعدادات العامة.', retry: 'إعادة المحاولة', empty: 'لا توجد إعدادات عامة منشورة.', name: 'اسم المتجر', description: 'وصف المتجر', rate: 'سعر الصرف', phone: 'الهاتف', whatsapp: 'واتساب', email: 'البريد الإلكتروني', address: 'العنوان', facebook: 'فيسبوك', instagram: 'إنستغرام' },
  en: { title: 'Settings', note: 'These are published public settings, shown read-only. Editing settings is not available through the Admin API.', loading: 'Loading settings…', error: 'Could not load public settings.', retry: 'Retry', empty: 'No public settings are published.', name: 'Store name', description: 'Store description', rate: 'Exchange rate', phone: 'Phone', whatsapp: 'WhatsApp', email: 'Email', address: 'Address', facebook: 'Facebook', instagram: 'Instagram' },
} as const;

export default function SettingsView({ lang }: { lang: Language }) {
  const t = copy[lang]; const [settings, setSettings] = useState<PublicSettings | null>(null); const [loading, setLoading] = useState(true); const [error, setError] = useState(false);
  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true); setError(false);
    try { const response = await apiRequest<{ settings?: PublicSettings | null }>('/api/content?section=settings', {}, signal); if (!signal?.aborted) setSettings(response.data.settings ?? null); }
    catch { if (!signal?.aborted) setError(true); }
    finally { if (!signal?.aborted) setLoading(false); }
  }, []);
  useEffect(() => { const controller = new AbortController(); const timer = window.setTimeout(() => void load(controller.signal), 0); return () => { window.clearTimeout(timer); controller.abort(); }; }, [load]);
  const rows: Array<[string, string | number | null]> = settings ? [[t.name, settings.storeName[lang]], [t.description, settings.storeDescription[lang]], [t.rate, `1 USD = ${new Intl.NumberFormat(lang === 'ar' ? 'ar' : 'en-US').format(settings.usdToSypRate)} SYP`], [t.phone, settings.contact.phone], [t.whatsapp, settings.contact.whatsapp], [t.email, settings.contact.email], [t.address, settings.contact.address[lang]], [t.facebook, settings.contact.facebook], [t.instagram, settings.contact.instagram]] : [];
  return <section dir={lang === 'ar' ? 'rtl' : 'ltr'} className="space-y-4 text-start"><h1 className="text-2xl font-black">{t.title}</h1><p role="note" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{t.note}</p>
    {loading ? <p role="status">{t.loading}</p> : error ? <p role="alert" className="text-rose-800">{t.error} <button type="button" onClick={() => void load()} className="font-bold underline">{t.retry}</button></p> : settings ? <dl className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2">{rows.map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-xs font-semibold text-slate-500">{label}</dt><dd dir="auto" className="break-words text-sm">{value || '—'}</dd></div>)}</dl> : <p>{t.empty}</p>}
  </section>;
}
