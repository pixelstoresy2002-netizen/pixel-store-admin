'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { dashboardOverview, fetchAnalytics, type AdminAnalytics } from '@/lib/dashboard-overview';
import { ApiError } from '@/lib/api';
import Link from 'next/link';
import { useDashboard } from '@/providers/dashboard';

export default function DashboardOverview() {
  const { lang } = useDashboard();
  const content = dashboardOverview(lang);
  const [data, setData] = useState<AdminAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const sequence = useRef(0);
  const load = useCallback(async (signal?: AbortSignal) => {
    const request = ++sequence.current;
    setLoading(true);
    setError(null);
    try {
      const result = await fetchAnalytics(signal);
      if (!signal?.aborted && request === sequence.current) setData(result);
    } catch (reason) {
      if (!signal?.aborted && request === sequence.current) setError(reason ?? new Error('Unknown error'));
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
  const t =
    lang === 'ar'
      ? {
          loading: 'جارٍ تحميل الإحصاءات…',
          error: 'تعذّر تحميل الإحصاءات.',
          retry: 'إعادة المحاولة',
          products: 'كل المنتجات',
          activeProducts: 'المنتجات الفعّالة',
          requests: 'كل الطلبات',
          offers: 'العروض الفعالة',
          services: 'الخدمات الفعالة',
          asOf: 'وقت البيانات',
          statuses: 'الطلبات حسب الحالة',
          offerNote: 'العروض الفعالة حسب حالة التفعيل والوقت، بغض النظر عن ظهور المنتج أو صلاحية الخصم.',
          names: ['جديد', 'تم التواصل', 'قيد المعالجة', 'مكتمل', 'ملغى'],
        }
      : {
          loading: 'Loading analytics…',
          error: 'Could not load analytics.',
          retry: 'Retry',
          products: 'Total products',
          activeProducts: 'Active products',
          requests: 'Total requests',
          offers: 'Active offers',
          services: 'Active services',
          asOf: 'Snapshot time',
          statuses: 'Requests by status',
          offerNote:
            'Active offers reflect enabled schedule, regardless of product visibility or discount validity.',
          names: ['New', 'Contacted', 'In progress', 'Completed', 'Cancelled'],
        };
  return (
    <section dir={lang === 'ar' ? 'rtl' : 'ltr'} className="text-start">
      <h1 className="text-2xl font-black">{content.title}</h1>
      {loading ? (
        <p role="status" className="mt-4">
          {t.loading}
        </p>
      ) : error ? (
        <p role="alert" className="mt-4 text-rose-800">
          {error instanceof ApiError && error.status === 403
            ? lang === 'ar'
              ? 'لا تملك صلاحية عرض الإحصاءات.'
              : 'You do not have access to analytics.'
            : t.error}{' '}
          {error instanceof ApiError && error.requestId && <span dir="ltr">({error.requestId})</span>}{' '}
          <button type="button" onClick={() => void load()} className="font-bold underline">
            {t.retry}
          </button>
        </p>
      ) : (
        data && (
          <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4">
            <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {(
                [
                  [t.products, data.products.total],
                  [t.activeProducts, data.products.active],
                  [t.requests, data.customerRequests.total],
                  [t.offers, data.offers.active],
                  [t.services, data.services.active],
                ] as const
              ).map(([label, value]) => (
                <div key={label}>
                  <dt className="text-sm text-slate-600">{label}</dt>
                  <dd className="text-xl font-bold">
                    {new Intl.NumberFormat(lang === 'ar' ? 'ar' : 'en-US').format(value)}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-xs text-slate-500">{t.offerNote}</p>
            <h2 className="mt-4 font-bold">{t.statuses}</h2>
            <dl className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
              {(['NEW', 'CONTACTED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'] as const).map((key, index) => (
                <div key={key}>
                  <dt className="text-sm text-slate-600">{t.names[index]}</dt>
                  <dd>
                    {new Intl.NumberFormat(lang === 'ar' ? 'ar' : 'en-US').format(
                      data.customerRequests.byStatus[key],
                    )}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-xs text-slate-500">
              {t.asOf}:{' '}
              <time dateTime={data.asOf}>
                {new Intl.DateTimeFormat(lang === 'ar' ? 'ar' : 'en-US', {
                  dateStyle: 'medium',
                  timeStyle: 'long',
                }).format(new Date(data.asOf))}
              </time>
            </p>
          </div>
        )
      )}
      <div className="mt-5 grid gap-4 md:grid-cols-2">
        {content.cards.map((card) => (
          <div key={card.destination} className="rounded-xl bg-white p-5">
            <h2 className="font-bold">{card.title}</h2>
            <p className="mt-2 text-sm text-slate-600">{card.description}</p>
            <Link
              prefetch={false}
              href={'/' + card.destination}
              className="mt-3 rounded border px-3 py-2 text-sm font-bold text-[#8e4deb] focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              {card.action}
            </Link>
          </div>
        ))}
      </div>
    </section>
  );
}
