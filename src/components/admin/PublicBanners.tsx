'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { bannerText, fetchPublicBanners, publicBannersError, safeBannerUrl } from '@/lib/public-banners';
import type { Language, PublicBanner } from '@/types/api';

const copy = {
  ar: { title: 'البانرات العامة', note: 'للقراءة فقط: تعرض القائمة بانرات الصفحة الرئيسية الظاهرة للعامة، وليست قائمة بانرات الإدارة الكاملة.', loading: 'جارٍ تحميل البانرات…', empty: 'لا توجد بانرات عامة حالياً.', retry: 'إعادة المحاولة', hero: 'رئيسي', promo: 'ترويجي', subtitle: 'العنوان الفرعي', destination: 'الوجهة', noDestination: 'لا توجد وجهة', unsafeDestination: 'الوجهة غير متاحة كرابط آمن', imageUnavailable: 'الصورة غير متاحة', id: 'المعرّف' },
  en: { title: 'Public banners', note: 'Read-only: these are publicly visible homepage banners, not the complete Admin inventory.', loading: 'Loading banners…', empty: 'There are no public banners currently.', retry: 'Retry', hero: 'Hero', promo: 'Promotional', subtitle: 'Subtitle', destination: 'Destination', noDestination: 'No destination', unsafeDestination: 'Destination is unavailable as a safe link', imageUnavailable: 'Image unavailable', id: 'ID' },
} as const;

function BannerCard({ banner, lang }: { banner: PublicBanner; lang: Language }) {
  const t = copy[lang]; const [imageFailed, setImageFailed] = useState(false);
  const image = safeBannerUrl(banner.imageUrl); const destination = safeBannerUrl(banner.destinationUrl);
  const title = bannerText(banner.title, lang); const subtitle = bannerText(banner.subtitle, lang); const destinationLabel = bannerText(banner.destinationLabel, lang);
  return <article className="min-w-0 rounded-xl border border-slate-200 bg-white p-5">
    {image && !imageFailed ? <div className="mb-4 overflow-hidden rounded-lg bg-slate-50">
      {/* External public URLs are intentionally loaded directly; no image proxy or arbitrary-domain configuration. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={image} alt={title ?? ''} referrerPolicy="no-referrer" loading="lazy" onError={() => setImageFailed(true)} className="max-h-64 w-full object-contain" />
    </div> : <p role="note" className="mb-4 rounded-lg bg-slate-50 p-4 text-sm text-slate-500">{t.imageUnavailable}</p>}
    <h2 dir="auto" className="break-words text-lg font-bold">{title || '—'}</h2>
    <p className="mt-1 text-sm text-slate-500">{banner.kind === 'HERO' ? t.hero : t.promo} <span dir="ltr">({banner.kind})</span></p>
    {subtitle && <p className="mt-3 whitespace-pre-wrap break-words text-sm"><span className="font-semibold">{t.subtitle}: </span><span dir="auto">{subtitle}</span></p>}
    <p className="mt-3 break-all text-sm"><span className="font-semibold">{t.destination}: </span>{destination ? <a href={destination} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" className="text-[#8e4deb] underline"><span dir="auto">{destinationLabel || destination}</span></a> : banner.destinationUrl ? <span>{t.unsafeDestination}: <span dir="auto">{banner.destinationUrl}</span></span> : t.noDestination}</p>
    {destination && destinationLabel && <p dir="ltr" className="mt-1 break-all text-xs text-slate-500">{banner.destinationUrl}</p>}
    <p className="mt-2 break-all text-xs text-slate-500">{t.id}: <span dir="ltr">{banner.id}</span></p>
  </article>;
}

export default function PublicBanners({ lang }: { lang: Language }) {
  const t = copy[lang]; const [banners, setBanners] = useState<PublicBanner[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState<unknown>(null);
  const sequence = useRef(0);
  const load = useCallback(async (signal?: AbortSignal) => {
    const request = ++sequence.current; setLoading(true); setError(null);
    try { const items = await fetchPublicBanners(signal); if (request === sequence.current && !signal?.aborted) setBanners(items); }
    catch (reason) { if (request === sequence.current && !signal?.aborted) setError(reason ?? new Error('Unknown')); }
    finally { if (request === sequence.current && !signal?.aborted) setLoading(false); }
  }, []);
  useEffect(() => { const counter = sequence; const controller = new AbortController(); const timer = window.setTimeout(() => void load(controller.signal), 0); return () => { window.clearTimeout(timer); controller.abort(); counter.current++; }; }, [load]);
  return <section dir={lang === 'ar' ? 'rtl' : 'ltr'} className="space-y-4 text-start"><h1 className="text-2xl font-black">{t.title}</h1><p role="note" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{t.note}</p>
    {loading ? <p role="status" className="rounded-xl bg-white p-6 text-sm text-slate-500">{t.loading}</p> : error ? <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{publicBannersError(error, lang)} <button type="button" onClick={() => void load()} className="font-bold underline">{t.retry}</button></div> : banners.length === 0 ? <p className="rounded-xl bg-white p-6 text-sm text-slate-500">{t.empty}</p> : <div className="grid gap-4 lg:grid-cols-2">{banners.map((banner) => <BannerCard key={`${banner.id}:${banner.imageUrl}`} banner={banner} lang={lang} />)}</div>}
  </section>;
}
