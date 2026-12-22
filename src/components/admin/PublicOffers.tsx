'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchPublicOffers, formatPublicOfferUsd, publicOffersError } from '@/lib/public-offers';
import type { Language, PublicOffer } from '@/types/api';

const labels = {
  ar: { title: 'العروض العامة', note: 'للقراءة فقط: تعرض القائمة العروض العامة الظاهرة حالياً، وليست قائمة جميع عروض الإدارة.', loading: 'جارٍ تحميل العروض…', empty: 'لا توجد عروض عامة حالياً.', retry: 'إعادة المحاولة', product: 'المنتج', original: 'السعر الأصلي', discounted: 'سعر العرض', savings: 'التوفير', starts: 'بداية العرض', ends: 'نهاية العرض', descriptionAr: 'الوصف بالعربية', descriptionEn: 'الوصف بالإنجليزية', slug: 'رابط المنتج', productId: 'معرّف المنتج' },
  en: { title: 'Public offers', note: 'Read-only: this feed shows currently visible public offers, not the complete Admin offers list.', loading: 'Loading offers…', empty: 'There are no public offers currently.', retry: 'Retry', product: 'Product', original: 'Original price', discounted: 'Offer price', savings: 'Savings', starts: 'Starts', ends: 'Ends', descriptionAr: 'Arabic description', descriptionEn: 'English description', slug: 'Product slug', productId: 'Product ID' },
} as const;

export default function PublicOffers({ lang }: { lang: Language }) {
  const t = labels[lang];
  const [offers, setOffers] = useState<PublicOffer[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState<unknown>(null);
  const sequence = useRef(0);
  const load = useCallback(async (signal?: AbortSignal) => {
    const request = ++sequence.current; setLoading(true); setError(null);
    try {
      const items = await fetchPublicOffers(signal);
      if (request === sequence.current && !signal?.aborted) setOffers(items);
    } catch (reason) { if (request === sequence.current && !signal?.aborted) setError(reason ?? new Error('Unknown')); }
    finally { if (request === sequence.current && !signal?.aborted) setLoading(false); }
  }, []);
  useEffect(() => { const counter = sequence; const controller = new AbortController(); const timer = window.setTimeout(() => void load(controller.signal), 0); return () => { window.clearTimeout(timer); controller.abort(); counter.current++; }; }, [load]);
  const date = (value: string) => new Intl.DateTimeFormat(lang === 'ar' ? 'ar' : 'en-US', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
  return <section dir={lang === 'ar' ? 'rtl' : 'ltr'} className="space-y-4 text-start">
    <h1 className="text-2xl font-black">{t.title}</h1>
    <p role="note" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{t.note}</p>
    {loading ? <p role="status" className="rounded-xl bg-white p-6 text-sm text-slate-500">{t.loading}</p> : error ? <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{publicOffersError(error, lang)} <button type="button" onClick={() => void load()} className="font-bold underline">{t.retry}</button></div> : offers.length === 0 ? <p className="rounded-xl bg-white p-6 text-sm text-slate-500">{t.empty}</p> : <div className="grid gap-4 lg:grid-cols-2">{offers.map((offer) => <article key={offer.id} className="min-w-0 rounded-xl border border-slate-200 bg-white p-5">
      <h2 dir="auto" className="break-words text-lg font-bold">{offer.title[lang] || offer.title[lang === 'ar' ? 'en' : 'ar'] || '—'}</h2>
      <p className="mt-1 break-words text-sm text-slate-600">{t.product}: <span dir="auto">{offer.product.name[lang] || offer.product.name[lang === 'ar' ? 'en' : 'ar'] || '—'}</span></p>
      {offer.description.ar && <p className="mt-3 whitespace-pre-wrap break-words text-sm"><span className="font-semibold">{t.descriptionAr}: </span><span lang="ar" dir="rtl">{offer.description.ar}</span></p>}
      {offer.description.en && <p className="mt-2 whitespace-pre-wrap break-words text-sm"><span className="font-semibold">{t.descriptionEn}: </span><span lang="en" dir="ltr">{offer.description.en}</span></p>}
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2"><div><dt className="text-xs text-slate-500">{t.original}</dt><dd>{formatPublicOfferUsd(offer.basePriceUsdCents, lang)}</dd></div><div><dt className="text-xs text-slate-500">{t.discounted}</dt><dd className="font-bold">{formatPublicOfferUsd(offer.priceUsdCents, lang)}</dd></div><div><dt className="text-xs text-slate-500">{t.savings}</dt><dd>{formatPublicOfferUsd(offer.savingsUsdCents, lang)}</dd></div><div><dt className="text-xs text-slate-500">{t.starts}</dt><dd>{date(offer.startsAt)}</dd></div><div><dt className="text-xs text-slate-500">{t.ends}</dt><dd>{date(offer.endsAt)}</dd></div><div><dt className="text-xs text-slate-500">SKU</dt><dd dir="ltr" className="break-all text-start">{offer.product.sku}</dd></div><div><dt className="text-xs text-slate-500">{t.slug}</dt><dd dir="ltr" className="break-all text-start">{offer.product.slug}</dd></div><div><dt className="text-xs text-slate-500">{t.productId}</dt><dd dir="ltr" className="break-all text-start">{offer.product.id}</dd></div></dl>
    </article>)}</div>}
  </section>;
}
