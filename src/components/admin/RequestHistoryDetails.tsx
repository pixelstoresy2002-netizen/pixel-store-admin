import { requestHistoryView } from '@/lib/request-history';
import type { AdminCustomerRequest, Language } from '@/types/api';

const labels = {
  en: { selection: 'Selected variant at inquiry', variantId: 'Variant ID', usd: 'USD at inquiry', syp: 'SYP at inquiry', rate: 'Exchange rate at inquiry' },
  ar: { selection: 'الخيار المحدد وقت الطلب', variantId: 'معرّف الخيار', usd: 'السعر بالدولار وقت الطلب', syp: 'السعر بالليرة وقت الطلب', rate: 'سعر الصرف وقت الطلب' },
} as const;

export default function RequestHistoryDetails({ item, lang }: { item: AdminCustomerRequest; lang: Language }) {
  const history = requestHistoryView(item, lang);
  if (!history.variant && !history.usdPrice && !history.sypPrice && !history.exchangeRate) return null;
  const t = labels[lang];
  return <div className="mt-3 rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
    {history.variant && <div className="mb-3 border-b border-slate-200 pb-3">
      <p className="text-xs font-semibold text-slate-500">{t.selection}</p>
      <p className="mt-1 font-semibold">{history.variant.axisName}: {history.variant.value}</p>
      <p className="mt-1 text-xs text-slate-500">{t.variantId}: <span dir="ltr" className="inline-block break-all font-mono">{history.variant.id}</span></p>
    </div>}
    <dl className="grid gap-2 sm:grid-cols-3">
      {history.usdPrice && <div><dt className="text-xs text-slate-500">{t.usd}</dt><dd className="font-semibold">{history.usdPrice}</dd></div>}
      {history.sypPrice && <div><dt className="text-xs text-slate-500">{t.syp}</dt><dd className="font-semibold">{history.sypPrice} SYP</dd></div>}
      {history.exchangeRate && <div><dt className="text-xs text-slate-500">{t.rate}</dt><dd className="font-semibold">1 USD = {history.exchangeRate} SYP</dd></div>}
    </dl>
  </div>;
}
