'use client';
import AdminSelect from '@/components/AdminSelect';
import PaginationControls from '@/components/PaginationControls';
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
import { displayDate } from '@/lib/syria-time';
import { linkedCount, LinkedProducts, productLabel, ReferenceStatus, useProductDirectory } from '@/features/products/ProductReferences';

import { useCategoryNames } from '@/hooks/use-category-names';

function OfferTime({ value, lang }: { value: string; lang: Language }) {
  const formatted = displayDate(value, lang);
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
  parents,
  lang,
}: {
  kind: ResourceKind;
  item: ResourceRecord;
  rows: ResourceRecord[];
  parents: Map<string, ResourceRecord | null>;
  lang: Language;
}) {
  const ar = lang === 'ar';
  const parent =
    kind === 'categories' && item.parentId ? rows.find((row) => row.id === item.parentId) ?? parents.get(String(item.parentId)) : undefined;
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
              <bdi>{String(parent?.[ar ? 'nameAr' : 'nameEn'] || parent?.nameAr || parent?.nameEn || (ar ? 'الفئة غير متاحة' : 'Category unavailable'))}</bdi>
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
          · {ar ? 'الفئات المرتبطة' : 'Associated categories'}: {item.categoryIds.length
            ? item.categoryIds.map((id: string) => {
              const category = parents.get(id);
              return String(category?.[ar ? 'nameAr' : 'nameEn'] || category?.nameAr || category?.nameEn ||
                (parents.has(id) ? (ar ? 'فئة غير متاحة' : 'Category unavailable') : (ar ? 'جارٍ التحميل…' : 'Loading…')));
            }).join(ar ? '، ' : ', ')
            : ar ? 'لا توجد فئات مرتبطة' : 'No associated categories'}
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
  const directory = useProductDirectory((kind === 'offers' && !!list?.items.length) || (kind === 'use-case-tags' && !!list?.items.some(row => linkedCount(row) !== 0)));
  const parents = useCategoryNames(kind === 'categories' && list ? list.items.flatMap(row =>
    typeof row.parentId === 'string' && !list.items.some(parent => parent.id === row.parentId) ? [row.parentId] : []) :
    kind === 'use-case-tags' && list ? list.items.flatMap(row => Array.isArray(row.categoryIds) ? row.categoryIds : []) : []);
  const query = route.params.toString();
  const from = resourceBase(kind) + (query ? '?' + query : '');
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
            {kind === 'use-case-tags' ? (lang === 'ar' ? 'بحث في استخدامات المنتجات' : 'Search product uses') : (lang === 'ar' ? 'بحث' : 'Search')}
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
          <AdminSelect lang={lang}
            value={status}
            onChange={(event) => change({ status: event.target.value })}
            className="admin-filter mt-1 block rounded border p-2 font-normal"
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
          </AdminSelect>
        </label>
        {kind === 'banners' && (
          <label className="text-sm font-semibold">
            {lang === 'ar' ? 'النوع' : 'Kind'}
            <AdminSelect lang={lang}
              value={bannerKind}
              onChange={(event) => change({ kind: event.target.value })}
              className="admin-filter mt-1 block rounded border p-2 font-normal"
            >
              <option value="">{lang === 'ar' ? 'الكل' : 'All'}</option>
              <option value="HERO">HERO</option>
              <option value="PROMO">PROMO</option>
            </AdminSelect>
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
        {kind === 'use-case-tags' ? (lang === 'ar' ? 'إضافة استخدام' : 'Add product use') : t.create}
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
            {kind === 'offers' && list.items.length > 0 && <ReferenceStatus directory={directory} lang={lang} />}
            <p className="text-sm text-slate-600">{lang === 'ar' ? 'عدد النتائج' : 'Results'}: {list.pagination.total.toLocaleString(lang)}</p>
            {list.items.length ? (
              <ul className="space-y-2">
                {list.items.map((item) => {
                  const name =
                    (kind === 'brands'
                      ? item.name
                      : kind === 'offers' || kind === 'banners'
                        ? item[lang === 'ar' ? 'titleAr' : 'titleEn']
                        : item[lang === 'ar' ? 'nameAr' : 'nameEn']) || item.nameAr || item.nameEn || item.titleAr || item.titleEn || item.slug || (lang === 'ar' ? 'الاسم غير متاح' : 'Name unavailable');
                  const product = kind === 'offers' && directory.result && directory.result !== 'error'
                    ? directory.result.products.find(product => product.id === item.productId) : undefined;
                  const linkedName = product ? productLabel(product, lang) : '';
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
                          <TaxonomyDetails kind={kind} item={item} rows={list.items} parents={parents} lang={lang} />
                        )}
                        {kind === 'offers' && directory.result && directory.result !== 'error' && <p><bdi>{linkedName || (lang === 'ar' ? 'المنتج غير متاح' : 'Product unavailable')}</bdi></p>}
                        {kind === 'offers' && (
                          <p className="mt-1 text-sm">
                            {formatPublicOfferUsd(Number(item.priceUsdCents), lang)} ·{' '}
                            <OfferTime value={String(item.startsAt)} lang={lang} /> –{' '}
                            <OfferTime value={String(item.endsAt)} lang={lang} />
                          </p>
                        )}
                        {kind === 'use-case-tags' && <LinkedProducts directory={directory} lang={lang} item={item} from={from} />}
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
                        aria-label={[t.edit + ' ' + String(name), linkedName].filter(Boolean).join(' — ')}
                        className="font-bold text-[#d75b24] underline disabled:opacity-40"
                      >
                        {t.edit}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p>{kind === 'use-case-tags' ? (lang === 'ar' ? 'لا توجد استخدامات منتجات مطابقة.' : 'No matching product uses.') : t.empty}</p>
            )}
            {pages.show && (
              <PaginationControls page={page} totalPages={pages.lastPage} lang={lang} onPage={next => { sequence.current++; change({ page: next }); }} />
            )}
          </>
        )
      )}
    </section>
  );
}
