import { displayDate } from '@/lib/syria-time';
import type { AdminCustomerRequest, Language } from '@/types/api';
import { labels } from './presentation';

export function RequestIdentity({ item, lang, titleId }: { item: AdminCustomerRequest; lang: Language; titleId: string }) {
  return <header className="request-card-header">
    <div className="min-w-0">
      <h2 id={titleId} className="font-bold"><bdi>{item.productName[lang] || item.productName.ar || '—'}</bdi></h2>
      <time dateTime={item.createdAt} className="text-sm text-slate-600">{displayDate(item.createdAt, lang)}</time>
    </div>
    <span className="request-status">{labels[item.status][lang]}</span>
  </header>;
}
