'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { safeBannerUrl } from '@/lib/public-banners';
import { fetchPublicService, fetchPublicServices, publicServicesError, serviceText } from '@/lib/public-services';
import type { Language, PublicService } from '@/types/api';

const copy = {
  ar: { title: 'الخدمات العامة', note: 'للقراءة فقط: تعرض القائمة الخدمات العامة الفعّالة، وليست قائمة خدمات الإدارة الكاملة.', loading: 'جارٍ تحميل الخدمات…', empty: 'لا توجد خدمات عامة حالياً.', retry: 'إعادة المحاولة', details: 'عرض التفاصيل', close: 'إخفاء التفاصيل', detailLoading: 'جارٍ تحميل تفاصيل الخدمة…', featured: 'خدمة مميزة', description: 'الوصف', images: 'صور الخدمة', noImages: 'لا توجد صور لهذه الخدمة.', imageUnavailable: 'الصورة غير متاحة', slug: 'الرابط', id: 'المعرّف' },
  en: { title: 'Public services', note: 'Read-only: this list shows active public services, not the complete Admin inventory.', loading: 'Loading services…', empty: 'There are no public services currently.', retry: 'Retry', details: 'Show details', close: 'Hide details', detailLoading: 'Loading service details…', featured: 'Featured service', description: 'Description', images: 'Service images', noImages: 'There are no images for this service.', imageUnavailable: 'Image unavailable', slug: 'Slug', id: 'ID' },
} as const;

function ServiceImage({ image, lang }: { image: PublicService['images'][number]; lang: Language }) {
  const [failed, setFailed] = useState(false); const src = safeBannerUrl(image.url);
  return src && !failed ? <div className="overflow-hidden rounded-lg bg-slate-50">
    {/* Public HTTPS images are loaded directly without an image proxy. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={src} alt={serviceText(image.alt, lang) ?? ''} referrerPolicy="no-referrer" loading="lazy" onError={() => setFailed(true)} className="max-h-64 w-full object-contain" />
  </div> : <p role="note" className="rounded-lg bg-slate-50 p-4 text-sm text-slate-500">{copy[lang].imageUnavailable}</p>;
}

function ServiceCard({ service, lang }: { service: PublicService; lang: Language }) {
  const t = copy[lang]; const panelId = useId(); const [open, setOpen] = useState(false); const [detail, setDetail] = useState<PublicService>();
  const [loading, setLoading] = useState(false); const [error, setError] = useState<unknown>(null); const sequence = useRef(0);
  const load = useCallback(async () => {
    const request = ++sequence.current; setLoading(true); setError(null);
    try { const item = await fetchPublicService(service.slug); if (request === sequence.current) setDetail(item); }
    catch (reason) { if (request === sequence.current) setError(reason ?? new Error('Unknown')); }
    finally { if (request === sequence.current) setLoading(false); }
  }, [service.slug]);
  useEffect(() => { const counter = sequence; return () => { counter.current++; }; }, []);
  function toggle() { if (!open && !detail && !loading && !error) void load(); setOpen(!open); }
  return <article className="min-w-0 rounded-xl border border-slate-200 bg-white p-5">
    <h2 dir="auto" className="break-words text-lg font-bold">{serviceText(service.name, lang) || '—'}</h2>
    {serviceText(service.shortDescription, lang) && <p dir="auto" className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-600">{serviceText(service.shortDescription, lang)}</p>}
    {service.isFeatured && <p className="mt-2 text-xs font-semibold text-[#8e4deb]">{t.featured}</p>}
    <button type="button" aria-expanded={open} aria-controls={panelId} onClick={toggle} className="mt-4 rounded-lg border border-[#8e4deb] px-3 py-2 text-sm font-bold text-[#8e4deb]">{open ? t.close : t.details}</button>
    <div id={panelId} hidden={!open} className="mt-4 space-y-3">
      {loading ? <p role="status" className="text-sm text-slate-500">{t.detailLoading}</p> : error ? <div role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{publicServicesError(error, lang)} <button type="button" onClick={() => void load()} className="font-bold underline">{t.retry}</button></div> : detail && <>
        {serviceText(detail.description, lang) && <div><h3 className="text-sm font-bold">{t.description}</h3><p dir="auto" className="mt-1 whitespace-pre-wrap break-words text-sm">{serviceText(detail.description, lang)}</p></div>}
        <p className="break-all text-xs text-slate-500">{t.slug}: <span dir="ltr">{detail.slug}</span> · {t.id}: <span dir="ltr">{detail.id}</span></p>
        <div><h3 className="mb-2 text-sm font-bold">{t.images}</h3>{detail.images.length ? <div className="grid gap-3 sm:grid-cols-2">{detail.images.map((image, index) => <ServiceImage key={`${index}:${image.url}`} image={image} lang={lang} />)}</div> : <p className="text-sm text-slate-500">{t.noImages}</p>}</div>
      </>}
    </div>
  </article>;
}

export default function PublicServices({ lang }: { lang: Language }) {
  const t = copy[lang]; const [services, setServices] = useState<PublicService[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState<unknown>(null); const sequence = useRef(0);
  const load = useCallback(async (signal?: AbortSignal) => {
    const request = ++sequence.current; setLoading(true); setError(null);
    try { const items = await fetchPublicServices(signal); if (request === sequence.current && !signal?.aborted) setServices(items); }
    catch (reason) { if (request === sequence.current && !signal?.aborted) setError(reason ?? new Error('Unknown')); }
    finally { if (request === sequence.current && !signal?.aborted) setLoading(false); }
  }, []);
  useEffect(() => { const counter = sequence; const controller = new AbortController(); const timer = window.setTimeout(() => void load(controller.signal), 0); return () => { window.clearTimeout(timer); controller.abort(); counter.current++; }; }, [load]);
  return <section dir={lang === 'ar' ? 'rtl' : 'ltr'} className="space-y-4 text-start"><h1 className="text-2xl font-black">{t.title}</h1><p role="note" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{t.note}</p>
    {loading ? <p role="status" className="rounded-xl bg-white p-6 text-sm text-slate-500">{t.loading}</p> : error ? <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{publicServicesError(error, lang)} <button type="button" onClick={() => void load()} className="font-bold underline">{t.retry}</button></div> : services.length === 0 ? <p className="rounded-xl bg-white p-6 text-sm text-slate-500">{t.empty}</p> : <div className="grid gap-4 lg:grid-cols-2">{services.map((service) => <ServiceCard key={`${service.id}:${service.slug}`} service={service} lang={lang} />)}</div>}
  </section>;
}
