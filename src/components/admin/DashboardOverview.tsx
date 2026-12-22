import { dashboardOverview, type OverviewDestination } from '@/lib/dashboard-overview';
import type { Language } from '@/types/api';

export default function DashboardOverview({ lang, onNavigate }: { lang: Language; onNavigate: (destination: OverviewDestination) => void }) {
  const content = dashboardOverview(lang);
  return <section dir={lang === 'ar' ? 'rtl' : 'ltr'} className="text-start">
    <h1 className="text-2xl font-black">{content.title}</h1>
    <p role="note" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{content.unavailable}</p>
    <div className="mt-5 grid gap-4 md:grid-cols-2">{content.cards.map((card) => <div key={card.destination} className="rounded-xl bg-white p-5"><h2 className="font-bold">{card.title}</h2><p className="mt-2 text-sm text-slate-600">{card.description}</p><button type="button" onClick={() => onNavigate(card.destination)} className="mt-3 rounded border px-3 py-2 text-sm font-bold text-[#8e4deb] focus-visible:outline-2 focus-visible:outline-offset-2">{card.action}</button></div>)}</div>
  </section>;
}
