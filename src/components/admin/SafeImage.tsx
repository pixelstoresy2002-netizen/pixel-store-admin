'use client';

import { useState } from 'react';
import { safeBannerUrl } from '@/lib/public-banners';
import type { Language } from '@/types/api';

export default function SafeImage({ url, alt, lang }: { url: string | null; alt: string; lang: Language }) {
  const [failed, setFailed] = useState(false);
  const src = safeBannerUrl(url);
  return src && !failed ? <div className="overflow-hidden rounded-lg bg-slate-50">
    {/* Verified HTTPS URLs are loaded directly without an image proxy. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={src} alt={alt} referrerPolicy="no-referrer" loading="lazy" onError={() => setFailed(true)} className="max-h-48 w-full object-contain" />
  </div> : <p role="note" className="rounded bg-slate-50 p-2 text-sm text-slate-500">{lang === 'ar' ? 'الصورة غير متاحة' : 'Image unavailable'}</p>;
}
