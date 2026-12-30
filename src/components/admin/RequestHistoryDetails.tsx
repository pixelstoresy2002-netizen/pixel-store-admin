import { requestHistoryView } from '@/lib/request-history';
import type { AdminCustomerRequest, Language } from '@/types/api';

const labels = {
  en: { selection: 'Selected variant at inquiry', variantId: 'Variant ID', usd: 'USD at inquiry', syp: 'SYP at inquiry', rate: 'Exchange rate at inquiry' },
  ar: { selection: 'الخيار المحدد وقت الطلب', variantId: 'معرّف الخيار', usd: 'السعر بالدولار وقت الطلب', syp: 'السعر بالليرة وقت الطلب', rate: 'سعر الصرف وقت الطلب' },
} as const;

export default function RequestHistoryDetails({ item, lang, heading = false }: { item: AdminCustomerRequest; lang: Language; heading?: boolean }) {
  const history = requestHistoryView(item, lang);
  if (!history.variant && !history.usdPrice && !history.sypPrice && !history.exchangeRate) return null;
  const t = labels[lang];
  return <div className="request-history">
    {heading && <h3>{lang === 'ar' ? 'لقطة وقت الطلب' : 'Snapshot at inquiry'}</h3>}
    {history.variant && <p className="mb-2 text-sm">
      <span className="text-slate-600">{t.selection}</span>{' · '}
      <bdi>{history.variant.axisName}</bdi>{' · '}<bdi>{history.variant.value}</bdi>
    </p>}
    <dl className="request-metrics">
      {history.usdPrice && <div><dt>{t.usd}</dt><dd><bdi dir="ltr">{history.usdPrice}</bdi></dd></div>}
      {history.sypPrice && <div><dt>{t.syp}</dt><dd><bdi dir="ltr">{history.sypPrice} SYP</bdi></dd></div>}
      {history.exchangeRate && <div><dt>{t.rate}</dt><dd><bdi dir="ltr">1 USD = {history.exchangeRate} SYP</bdi></dd></div>}
    </dl>
  </div>;
}
