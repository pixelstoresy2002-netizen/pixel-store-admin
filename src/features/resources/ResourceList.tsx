'use client';
import { searchHints } from '@/lib/search-hints';
import { ClearFilters } from '@/components/ClearFilters';
import { EditIconButton } from '@/components/EditIconButton';
import { TaxonomyNavigation } from './TaxonomyNavigation';
import { CategoryStatus } from './TaxonomyStatus';
import { BrandCreate, BrandRow } from './BrandManagement';
import { PageHeader } from '@/components/PageHeader';
import AdminSelect from '@/components/AdminSelect';
import PaginationControls from '@/components/PaginationControls';
import Link from 'next/link';
import { useCallback, useEffect, useLayoutEffect, useState, useRef } from 'react';
import { ApiError } from '@/lib/api';
import {
  fetchResource,
  type ResourceKind,
  type ResourceRecord,
  type ResourceList as ListData,
} from '@/lib/admin-resources';
import { paginationState } from '@/lib/pagination';
import { listPage, updateListUrl } from '@/hooks/use-management-route';
import { isTaxonomy, organizationTitle, resourceNames, titles, offerStates, apiFeedback, resourceBase, resourceCopy } from './presentation';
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
  if (kind === 'categories') return <p className="resource-meta">
    {item.parentId === null ? (ar ? 'فئة رئيسية' : 'Main category') : <>
      {ar ? 'فئة فرعية ضمن: ' : 'Subcategory under: '}<bdi>{String(parent?.[ar ? 'nameAr' : 'nameEn'] || parent?.nameAr || parent?.nameEn ||
        (parents.has(String(item.parentId)) ? (ar ? 'فئة غير متاحة' : 'Category unavailable') : (ar ? 'جارٍ تحميل اسم الفئة…' : 'Loading category name…')))}</bdi>
      {parent?.isActive === false && (ar ? ' (غير فعّالة)' : ' (Inactive)')}
    </>}
  </p>;
  if (kind !== 'use-case-tags' || !Array.isArray(item.categoryIds)) return null;
  const roots = item.categoryIds.map((id: string) => parents.get(id)).filter(row => row?.parentId === null);
  const names = roots.map(row => String(row?.[ar ? 'nameAr' : 'nameEn'] || row?.nameAr || row?.nameEn));
  const loading = item.categoryIds.some((id: string) => !parents.has(id));
  const unresolved = item.categoryIds.some((id: string) => !parents.get(id));
  return <div className="use-categories resource-meta">
    <span>{ar ? 'الفئات المناسبة' : 'Applicable categories'}</span>
    {names.slice(0,2).map((name,index) => <bdi className="use-category" key={roots[index]?.id}>{name}</bdi>)}
    {names.length > 2 && <bdi className="use-category" dir="ltr">+{(names.length-2).toLocaleString(lang)}</bdi>}
    {loading ? <span>{ar ? 'جارٍ التحميل…' : 'Loading…'}</span> : unresolved ? <span>{ar ? 'بعض الفئات غير متاحة' : 'Some categories unavailable'}</span>
      : !names.length && <span>{ar ? 'لا توجد فئات رئيسية مرتبطة' : 'No main categories assigned'}</span>}
  </div>;
}

export default function ResourceList({ kind }: { kind: ResourceKind }) {
  const { lang } = useDashboard();
  const route = useManagementRoute(resourceBase(kind));
  const page = listPage(route.params.get('page'));
  const q = kind === 'banners' ? '' : route.params.get('q') ?? '',
    status = route.params.get('status') ?? '',
    bannerKind = kind === 'banners' ? route.params.get('kind') ?? '' : '';
  const sequence = useRef(0);
  const [list, setList] = useState<ListData | null>(null);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState<unknown>(null);
  const [brandCreated, setBrandCreated] = useState(false);
  const results = useRef<HTMLParagraphElement>(null);
  const previousControl = useRef<Element | null>(null);
  useLayoutEffect(() => {
    const control = previousControl.current;
    if (control && !control.isConnected && document.activeElement === document.body) results.current?.focus();
    previousControl.current = null;
  }, [list]);
  const load = useCallback(
    async (signal?: AbortSignal, keepRows = false) => {
      const request = ++sequence.current;
      if (!keepRows) setLoading(true);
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
        if (keepRows && typeof document !== 'undefined') {
          previousControl.current = document.activeElement?.closest?.('.brand-row,.category-card') ? document.activeElement : null;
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
  const currentLoad = useRef(load);
  useLayoutEffect(() => { currentLoad.current = load; }, [load]);
  const refreshTaxonomy = useCallback(() => currentLoad.current(undefined, true), []);
  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => void load(controller.signal), 180);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [load]);
  const directory = useProductDirectory((kind === 'offers' && !!list?.items.length) || (kind === 'use-case-tags' && !!list?.items.some(row => linkedCount(row) !== 0)), kind === 'use-case-tags');
  const parents = useCategoryNames(kind === 'categories' && list ? list.items.flatMap(row =>
    typeof row.parentId === 'string' && !list.items.some(parent => parent.id === row.parentId) ? [row.parentId] : []) :
    kind === 'use-case-tags' && list ? list.items.flatMap(row => Array.isArray(row.categoryIds) ? row.categoryIds : []) : []);
  const knownCategories = new Map(parents);
  if (kind === 'categories') for (const row of list?.items ?? []) knownCategories.set(row.id, row);
  const query = route.params.toString();
  const from = resourceBase(kind) + (query ? '?' + query : '');
  const t = resourceCopy(lang);
  const taxonomy = isTaxonomy(kind);
  const pages = paginationState(page, Math.min(10000, list?.pagination.totalPages ?? 0));
  function change(changes: Record<string, string | number>) {
    if (updateListUrl({ page: 1, ...changes })) {
      setBrandCreated(false);
      sequence.current++;
      setLoading(true);
    }
  }
  return (
    <section dir={lang === 'ar' ? 'rtl' : 'ltr'} className="space-y-4 text-start">
      <PageHeader title={(taxonomy ? organizationTitle : titles[kind])[lang]} />
      {taxonomy && <TaxonomyNavigation lang={lang} />}
      <div className="admin-filter-toolbar resource-toolbar">
        {kind !== 'banners' && (
          <label className="admin-filter-search">
            {kind === 'use-case-tags' ? (lang === 'ar' ? 'بحث في استخدامات المنتجات' : 'Search product uses') : (lang === 'ar' ? 'بحث' : 'Search')}
            <input
              maxLength={120}
              dir={lang === 'ar' ? 'rtl' : 'ltr'} placeholder={searchHints[kind][lang]}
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
        <ClearFilters lang={lang} active={Boolean(q || status || bannerKind)}
          onClear={() => change(kind === 'banners' ? { status: '', kind: '' } : { q: '', status: '' })} />
        {kind === 'brands' ? <BrandCreate lang={lang} refresh={refreshTaxonomy} onCreated={() => setBrandCreated(true)} /> :
        <Link prefetch={false} href={route.link('new')} className="admin-action admin-action-primary">
          {t.create} {resourceNames[kind][lang]}
        </Link>}
      </div>
      {kind === 'brands' && brandCreated && <p role="status">{lang === 'ar' ? 'تمت إضافة العلامة التجارية.' : 'Brand added.'}</p>}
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
            <p ref={results} tabIndex={kind === 'brands' || kind === 'categories' ? -1 : undefined} role="status" className="resource-results">{lang === 'ar' ? 'عدد النتائج' : 'Results'}: {list.pagination.total.toLocaleString(lang)}</p>
            {list.items.length ? (
              kind === 'brands' ? <ul className="brand-list">{list.items.map(item =>
                <BrandRow key={item.id} item={item} lang={lang} refresh={refreshTaxonomy} />)}</ul> : <ul className="resource-list">
                {list.items.map((item) => {
                  const name =
                    (kind === 'offers' || kind === 'banners'
                        ? item[lang === 'ar' ? 'titleAr' : 'titleEn']
                        : item[lang === 'ar' ? 'nameAr' : 'nameEn']) || item.nameAr || item.nameEn || item.titleAr || item.titleEn || (kind !== 'categories' && item.slug) || (lang === 'ar' ? 'الاسم غير متاح' : 'Name unavailable');
                  const product = kind === 'offers' && directory.result && directory.result !== 'error'
                    ? directory.result.products.find(product => product.id === item.productId) : undefined;
                  const linkedName = product ? productLabel(product, lang) : '';
                  const isActive = kind === 'offers' ? item.isEnabled : item.isActive;
                  return (
                    <li
                      key={item.id}
                      className={kind === 'use-case-tags' ? 'management-card resource-card use-card' : kind === 'categories' ? 'management-card resource-card category-card' : 'management-card resource-card'}
                    >
                      {(kind === 'use-case-tags' || kind === 'categories') && (
                        <Link prefetch={false} href={route.link(item.id + '/edit')} className="resource-card-link"
                          title={kind === 'categories' ? `${t.edit} ${resourceNames[kind][lang]} — ${name}` : undefined}
                          aria-label={`${t.edit} ${resourceNames[kind][lang]} — ${name}`} />
                      )}
                      {kind === 'banners' && (
                        <div className="resource-thumbnail">
                          <SafeImage
                            key={String(item.imageUrl)}
                            url={String(item.imageUrl)}
                            alt={String(name)}
                            lang={lang}
                          />
                        </div>
                      )}
                      <div className="resource-content">
                        <div className="resource-identity">
                          <p className="font-bold" dir="auto">{String(name)}</p>
                          {kind !== 'categories' && <p className="resource-status">
                            {kind === 'offers' ? offerStates[String(item.state)][lang] : isActive ? t.active : t.inactive}
                          </p>}
                        </div>
                        {kind === 'banners' && (
                          <p className="text-xs text-slate-600">
                            <bdi>{String(item.kind)}</bdi>
                          </p>
                        )}
                        {(kind === 'categories' || kind === 'use-case-tags') && (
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
                      {kind === 'categories' && <CategoryStatus lang={lang} name={String(name)} item={item} known={knownCategories} refresh={refreshTaxonomy} />}
                      {kind !== 'use-case-tags' && kind !== 'categories' && <EditIconButton href={route.link(item.id + '/edit')}
                        label={[`${t.edit} ${resourceNames[kind][lang]} — ${name}`, linkedName].filter(Boolean).join(' — ')} />}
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
