'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState, useRef } from 'react';
import { ApiError } from '@/lib/api';
import {
  fetchResource,
  type ResourceKind,
  type ResourceRecord,
  type ResourceList as ListData,
} from '@/lib/admin-resources';
import { paginationState } from '@/lib/pagination';
import { listPage, updateListUrl } from '@/hooks/use-management-route';
import { titles, offerStates, apiFeedback, resourceBase, resourceCopy } from './presentation';
import SafeImage from '@/components/admin/SafeImage';
import { formatPublicOfferUsd } from '@/lib/public-offers';
import type { Language } from '@/types/api';
import { useDashboard } from '@/providers/dashboard';
import { useManagementRoute } from '@/hooks/use-management-route';
function OfferTime({ value, lang }: { value: string; lang: Language }) {
  const formatted = new Intl.DateTimeFormat(lang, {
    dateStyle: 'medium',
    timeStyle: 'long',
    timeZone: 'UTC',
  }).format(new Date(value));
  return (
    <time dateTime={value}>
      <bdi>{formatted}</bdi>
    </time>
  );
}

function TaxonomyDetails({
  kind,
  item,
  rows,
  lang,
}: {
  kind: ResourceKind;
  item: ResourceRecord;
  rows: ResourceRecord[];
  lang: Language;
}) {
  const ar = lang === 'ar';
  const parent =
    kind === 'categories' && item.parentId ? rows.find((row) => row.id === item.parentId) : undefined;
  return (
    <p className="mt-1 break-words text-xs text-slate-600">
      {ar ? 'الترتيب' : 'Sort order'} {String(item.sortOrder)}
      {kind === 'categories' && (
        <>
          {' '}
          ·{' '}
          {item.parentId ? (
            <>
              {ar ? 'الفئة الأب' : 'Parent category'}:{' '}
              <bdi>{String(parent?.[ar ? 'nameAr' : 'nameEn'] ?? item.parentId)}</bdi>
            </>
          ) : ar ? (
            'فئة رئيسية'
          ) : (
            'Top-level category'
          )}
        </>
      )}
      {kind === 'use-case-tags' && Array.isArray(item.categoryIds) && (
        <>
          {' '}
          · {ar ? 'الفئات المرتبطة' : 'Associated categories'}: {item.categoryIds.length}
        </>
      )}
    </p>
  );
}

export function TaxonomyLinks({ lang }: { lang: Language }) {
  return (
    <nav className="flex flex-wrap gap-2">
      {(['categories', 'brands', 'use-case-tags'] as const).map((kind) => (
        <Link key={kind} prefetch={false} href={resourceBase(kind)} className="rounded border px-3 py-2">
          {titles[kind][lang]}
        </Link>
      ))}
    </nav>
  );
}
export default function ResourceList({ kind }: { kind: ResourceKind }) {
  const { lang } = useDashboard();
  const route = useManagementRoute(resourceBase(kind));
  const page = listPage(route.params.get('page'));
  const q = route.params.get('q') ?? '',
    status = route.params.get('status') ?? '',
    bannerKind = route.params.get('kind') ?? '';
  const sequence = useRef(0);
  const [list, setList] = useState<ListData | null>(null);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState<unknown>(null);
  const load = useCallback(
    async (signal?: AbortSignal) => {
      const request = ++sequence.current;
      setLoading(true);
      setListError(null);
      try {
        const result = await fetchResource(kind, page, signal, { q, status, bannerKind });
        if (request !== sequence.current || signal?.aborted) return;
        const lastPage = Math.max(1, result.pagination.totalPages);
        if (page > lastPage) {
          sequence.current++;
          updateListUrl({ page: lastPage });
          return;
        }
        setList(result);
      } catch (error) {
        if (request === sequence.current && !signal?.aborted)
          setListError(error ?? new Error('Unknown error'));
      } finally {
        if (request === sequence.current && !signal?.aborted) setLoading(false);
      }
    },
    [kind, page, q, status, bannerKind],
  );
  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => void load(controller.signal), 180);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [load]);
  const t = resourceCopy(lang);
  const pages = paginationState(page, Math.min(10000, list?.pagination.totalPages ?? 0));
  function change(changes: Record<string, string | number>) {
    if (updateListUrl({ page: 1, ...changes })) {
      sequence.current++;
      setLoading(true);
    }
  }
  return (
    <section dir={lang === 'ar' ? 'rtl' : 'ltr'} className="space-y-4 text-start">
      <h1 className="text-2xl font-black">{titles[kind][lang]}</h1>
      {resourceBase(kind).startsWith('/taxonomy/') && <TaxonomyLinks lang={lang} />}
      <div className="flex flex-wrap items-end gap-3">
        {kind !== 'banners' && (
          <label className="text-sm font-semibold">
            {lang === 'ar' ? 'بحث' : 'Search'}
            <input
              maxLength={120}
              value={q}
              onChange={(event) => change({ q: event.target.value })}
              className="mt-1 block rounded border p-2 font-normal"
            />
          </label>
        )}
        <label className="text-sm font-semibold">
          {lang === 'ar' ? 'الحالة' : 'Status'}
          <select
            value={status}
            onChange={(event) => change({ status: event.target.value })}
            className="mt-1 block rounded border p-2 font-normal"
          >
            <option value="">{lang === 'ar' ? 'الكل' : 'All'}</option>
            {kind === 'offers' ? (
              (['DISABLED', 'SCHEDULED', 'ACTIVE', 'EXPIRED'] as const).map((value) => (
                <option key={value} value={value}>
                  {offerStates[value][lang]}
                </option>
              ))
            ) : (
              <>
                <option value="true">{t.active}</option>
                <option value="false">{t.inactive}</option>
              </>
            )}
          </select>
        </label>
        {kind === 'banners' && (
          <label className="text-sm font-semibold">
            {lang === 'ar' ? 'النوع' : 'Kind'}
            <select
              value={bannerKind}
              onChange={(event) => change({ kind: event.target.value })}
              className="mt-1 block rounded border p-2 font-normal"
            >
              <option value="">{lang === 'ar' ? 'الكل' : 'All'}</option>
              <option value="HERO">HERO</option>
              <option value="PROMO">PROMO</option>
            </select>
          </label>
        )}
        <button
          type="button"
          disabled={!q && !status && !bannerKind}
          onClick={() => change({ q: '', status: '', kind: '' })}
          className="rounded border px-3 py-2 disabled:opacity-40"
        >
          {lang === 'ar' ? 'إعادة ضبط التصفية' : 'Reset filters'}
        </button>
      </div>
      <Link
        prefetch={false}
        href={route.link('new')}
        className="inline-block rounded-lg bg-[#e86930] px-4 py-2 font-bold text-white"
      >
        {t.create}
      </Link>
      {loading ? (
        <p role="status">{t.loading}</p>
      ) : listError ? (
        <p role="alert">
          {listError instanceof ApiError ? apiFeedback(listError, lang, t.failed) : t.failed}{' '}
          {listError instanceof ApiError && listError.requestId && (
            <span dir="ltr">({listError.requestId})</span>
          )}{' '}
          <button type="button" onClick={() => void load()} className="font-bold underline">
            {t.retry}
          </button>
        </p>
      ) : (
        list && (
          <>
            {kind === 'offers' && list.asOf && (
              <p className="text-xs text-slate-600">
                {lang === 'ar' ? 'حالة العروض حسب وقت الخادم' : 'Offer states as of'}{' '}
                <OfferTime value={list.asOf} lang={lang} />
              </p>
            )}
            {list.items.length ? (
              <ul className="space-y-2">
                {list.items.map((item) => {
                  const name =
                    kind === 'brands'
                      ? item.name
                      : kind === 'offers' || kind === 'banners'
                        ? item[lang === 'ar' ? 'titleAr' : 'titleEn']
                        : item[lang === 'ar' ? 'nameAr' : 'nameEn'];
                  const isActive = kind === 'offers' ? item.isEnabled : item.isActive;
                  return (
                    <li
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-white p-3"
                    >
                      {kind === 'banners' && (
                        <div className="w-32">
                          <SafeImage
                            key={String(item.imageUrl)}
                            url={String(item.imageUrl)}
                            alt={String(name)}
                            lang={lang}
                          />
                        </div>
                      )}
                      <div>
                        <p className="font-bold" dir="auto">
                          {String(name)}
                        </p>
                        <p className="break-all text-xs text-slate-500">
                          <span dir="ltr">{item.id}</span> ·{' '}
                          {kind === 'offers'
                            ? offerStates[String(item.state)][lang]
                            : isActive
                              ? t.active
                              : t.inactive}
                        </p>
                        {kind === 'banners' && (
                          <p className="text-xs text-slate-600">
                            <bdi>{String(item.kind)}</bdi> · {lang === 'ar' ? 'الترتيب' : 'Sort order'}{' '}
                            {String(item.sortOrder)}
                          </p>
                        )}
                        {(kind === 'categories' || kind === 'brands' || kind === 'use-case-tags') && (
                          <TaxonomyDetails kind={kind} item={item} rows={list.items} lang={lang} />
                        )}
                        {kind === 'offers' && (
                          <p className="mt-1 text-sm">
                            {formatPublicOfferUsd(Number(item.priceUsdCents), lang)} ·{' '}
                            <OfferTime value={String(item.startsAt)} lang={lang} /> –{' '}
                            <OfferTime value={String(item.endsAt)} lang={lang} />
                          </p>
                        )}
                        {kind === 'services' && (
                          <p dir="auto" className="mt-1 whitespace-pre-wrap text-sm">
                            {String(item[lang === 'ar' ? 'shortDescriptionAr' : 'shortDescriptionEn'] ?? '')}
                          </p>
                        )}
                        {kind === 'services' && Array.isArray(item.images) && item.images.length > 0 && (
                          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
                            {[...item.images]
                              .sort((a, b) => a.sortOrder - b.sortOrder)
                              .slice(0, 5)
                              .map(
                                (image: {
                                  id: string;
                                  url: string;
                                  altAr: string | null;
                                  altEn: string | null;
                                }) => (
                                  <SafeImage
                                    key={`${image.id}:${image.url}`}
                                    url={image.url}
                                    alt={(lang === 'ar' ? image.altAr : image.altEn) ?? ''}
                                    lang={lang}
                                  />
                                ),
                              )}
                          </div>
                        )}
                      </div>
                      <Link
                        prefetch={false}
                        href={route.link(item.id + '/edit')}
                        aria-label={`${t.edit} ${String(name)} (${item.id})`}
                        className="font-bold text-[#d75b24] underline disabled:opacity-40"
                      >
                        {t.edit}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p>{t.empty}</p>
            )}
            {pages.show && (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={!pages.canPrevious}
                  onClick={() => {
                    sequence.current++;
                    change({ page: page - 1 });
                  }}
                  className="rounded border px-3 py-1 disabled:opacity-40"
                >
                  {t.previous}
                </button>
                <span>
                  {t.page} {page}/{pages.lastPage}
                </span>
                <button
                  type="button"
                  disabled={!pages.canNext}
                  onClick={() => {
                    sequence.current++;
                    change({ page: page + 1 });
                  }}
                  className="rounded border px-3 py-1 disabled:opacity-40"
                >
                  {t.next}
                </button>
              </div>
            )}
          </>
        )
      )}
    </section>
  );
}
