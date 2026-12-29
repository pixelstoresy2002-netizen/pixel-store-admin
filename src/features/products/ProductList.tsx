'use client';
import AdminSelect from '@/components/AdminSelect';
import PaginationControls from '@/components/PaginationControls';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PackagePlus, Pencil } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { productLabel } from './ProductReferences';
import { useDashboard } from '@/providers/dashboard';
import { listPage, useManagementRoute } from '@/hooks/use-management-route';
import { updateListUrl } from '@/hooks/use-management-route';
import { Field, inputClass, categoryLabel } from './fields';
import type { ProductResponse } from './data';
import { apiRequest } from '@/lib/api';
import {
  hasProductFilters,
  initialProductFilters,
  productListQuery,
  readProductFilters,
  type ProductListFilters,
} from '@/lib/product-list';
import { paginationState } from '@/lib/pagination';
import { localizedProductError, stockLabel } from '@/lib/product-localization';
export default function ProductList() {
  const { lang } = useDashboard();
  const route = useManagementRoute('/products');
  const router = useRouter();
  const filters = useMemo(() => readProductFilters(route.params), [route.params]);
  const page = listPage(route.params.get('page'));
  const [data, setData] = useState<ProductResponse>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const requestRef = useRef(0);
  const load = useCallback(
    async (signal?: AbortSignal) => {
      const request = ++requestRef.current;
      setLoading(true);
      setError(null);
      try {
        const query = productListQuery(filters, page);
        const response = await apiRequest<ProductResponse>(`/api/admin/products?${query}`, {}, signal);
        if (request !== requestRef.current || signal?.aborted) return;
        const lastPage = Math.max(1, response.data.pagination.totalPages);
        if (page > lastPage) {
          requestRef.current++;
          updateListUrl({ page: lastPage });
          return;
        }
        setData(response.data);
      } catch (reason) {
        if (
          request === requestRef.current &&
          !signal?.aborted &&
          !(reason instanceof DOMException && reason.name === 'AbortError')
        )
          setError(reason ?? new Error('Unknown error'));
      } finally {
        if (request === requestRef.current && !signal?.aborted) setLoading(false);
      }
    },
    [page, filters],
  );
  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => void load(controller.signal), 180);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [load]);
  function updateFilter<K extends keyof ProductListFilters>(key: K, value: ProductListFilters[K]) {
    change({ page: 1, [key]: value });
  }
  function change(values: Record<string, string | number>) {
    if (updateListUrl(values)) {
      requestRef.current++;
      setLoading(true);
      setError(null);
    }
  }
  function changePage(next: number) {
    change({ page: next });
  }
  function resetFilters() {
    change({ ...initialProductFilters, page: 1, sort: '', order: '' });
  }
  const references = data?.references;
  const pages = paginationState(page, Math.min(10000, data?.pagination.totalPages ?? 0));
  return (
    <section dir={lang === 'ar' ? 'rtl' : 'ltr'} className="space-y-5 text-start">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black">{lang === 'ar' ? 'المنتجات' : 'Products'}</h1>
          <p className="text-sm text-slate-500">
            {lang === 'ar' ? 'عدد النتائج' : 'Results'}:{' '}
            {!loading && !error && data
              ? data.pagination.total.toLocaleString(lang)
              : '—'}
            {!loading && !error && data && data.items.length > 0 && (
              <> · {lang === 'ar' ? 'المعروض' : 'Showing'}{' '}
                <bdi>{((page - 1) * data.pagination.limit + 1).toLocaleString(lang)}–{((page - 1) * data.pagination.limit + data.items.length).toLocaleString(lang)}</bdi>
              </>
            )}
          </p>
        </div>
        <Link
          prefetch={false}
          href={route.link('new')}
          className="inline-flex items-center gap-2 rounded-lg bg-[#e86930] px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
        >
          <PackagePlus className="size-4" />
          {lang === 'ar' ? 'إضافة منتج' : 'Add product'}
        </Link>
      </div>
      {Boolean(error) && (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          {localizedProductError(error, lang)}{' '}
          <button type="button" onClick={() => void load()} className="font-bold underline">
            {lang === 'ar' ? 'إعادة المحاولة' : 'Retry'}
          </button>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Field label={lang === 'ar' ? 'البحث' : 'Search'}>
          <input
            maxLength={120}
            value={filters.search}
            onChange={(event) => updateFilter('search', event.target.value)}
            placeholder={lang === 'ar' ? 'اسم المنتج' : 'Product name'}
            className={inputClass}
          />
        </Field>
        <Field label={lang === 'ar' ? 'الفئة' : 'Category'}>
          <AdminSelect lang={lang}
            className={`${inputClass} admin-filter`}
            value={filters.categoryId}
            onChange={(event) => updateFilter('categoryId', event.target.value)}
          >
            <option value="">{lang === 'ar' ? 'جميع الفئات' : 'All categories'}</option>
            {references?.categories.map((item) => (
              <option key={item.id} value={item.id}>
                {categoryLabel(item, references.categories, lang)}
              </option>
            ))}
          </AdminSelect>
        </Field>
        <Field label={lang === 'ar' ? 'العلامة' : 'Brand'}>
          <AdminSelect lang={lang}
            className={`${inputClass} admin-filter`}
            value={filters.brandId}
            onChange={(event) => updateFilter('brandId', event.target.value)}
          >
            <option value="">{lang === 'ar' ? 'جميع العلامات' : 'All brands'}</option>
            {references?.brands.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </AdminSelect>
        </Field>
        <Field label={lang === 'ar' ? 'الحالة' : 'Condition'}>
          <AdminSelect lang={lang}
            className={`${inputClass} admin-filter`}
            value={filters.condition}
            onChange={(event) =>
              updateFilter('condition', event.target.value as ProductListFilters['condition'])
            }
          >
            <option value="">{lang === 'ar' ? 'الكل' : 'All'}</option>
            <option value="NEW">{lang === 'ar' ? 'جديد' : 'New'}</option>
            <option value="USED">{lang === 'ar' ? 'مستعمل' : 'Used'}</option>
          </AdminSelect>
        </Field>
        <Field label={lang === 'ar' ? 'الظهور' : 'Visibility'}>
          <AdminSelect lang={lang}
            className={`${inputClass} admin-filter`}
            value={filters.active}
            onChange={(event) => updateFilter('active', event.target.value as ProductListFilters['active'])}
          >
            <option value="">{lang === 'ar' ? 'الكل' : 'All'}</option>
            <option value="true">{lang === 'ar' ? 'ظاهر' : 'Visible'}</option>
            <option value="false">{lang === 'ar' ? 'مخفي' : 'Hidden'}</option>
          </AdminSelect>
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label={lang === 'ar' ? 'الترتيب حسب' : 'Sort by'}>
            <AdminSelect lang={lang}
              className={`${inputClass} admin-filter`}
              value={filters.sort}
              onChange={(event) => updateFilter('sort', event.target.value as ProductListFilters['sort'])}
            >
              <option value="updatedAt">{lang === 'ar' ? 'آخر تحديث' : 'Updated'}</option>
              <option value="createdAt">{lang === 'ar' ? 'تاريخ الإنشاء' : 'Created'}</option>
              <option value="priceUsd">{lang === 'ar' ? 'السعر' : 'Price'}</option>
              <option value="name">{lang === 'ar' ? 'الاسم' : 'Name'}</option>
              {filters.sort === 'sku' && <option value="sku">{lang === 'ar' ? 'الترتيب المحفوظ' : 'Saved order'}</option>}

            </AdminSelect>
          </Field>
          <Field label={lang === 'ar' ? 'الاتجاه' : 'Order'}>
            <AdminSelect lang={lang}
              className={`${inputClass} admin-filter`}
              value={filters.order}
              onChange={(event) => updateFilter('order', event.target.value as ProductListFilters['order'])}
            >
              <option value="desc">{lang === 'ar' ? 'تنازلي' : 'Descending'}</option>
              <option value="asc">{lang === 'ar' ? 'تصاعدي' : 'Ascending'}</option>
            </AdminSelect>
          </Field>
        </div>
      </div>
      <button
        type="button"
        disabled={!hasProductFilters(filters)}
        onClick={resetFilters}
        className="rounded-lg border px-3 py-2 text-sm font-semibold disabled:opacity-50"
      >
        {lang === 'ar' ? 'إعادة ضبط التصفية والترتيب' : 'Reset filters and sorting'}
      </button>
      {loading ? (
        <p role="status" className="rounded-xl bg-white p-8 text-center text-sm text-slate-500">
          {lang === 'ar' ? 'جارٍ التحميل…' : 'Loading…'}
        </p>
      ) : (
        !error &&
        data && (
          <div
            role="region"
            tabIndex={0}
            aria-label={
              lang === 'ar'
                ? 'جدول المنتجات؛ مرر أفقياً عند الحاجة'
                : 'Products table; scroll horizontally if needed'
            }
            className="overflow-x-auto rounded-xl border border-slate-200 bg-white focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <table className="w-full min-w-[600px] text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>

                  <th className="p-3 text-start">{lang === 'ar' ? 'المنتج' : 'Product'}</th>
                  <th className="p-3 text-start">{lang === 'ar' ? 'السعر' : 'Price'}</th>
                  <th className="p-3 text-start">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
                  <th className="p-3" />
                </tr>
              </thead>
              <tbody>
                {data.items.map((product) => {
                  const href = route.link(product.id + '/edit');
                  const name = productLabel(product, lang);
                  const editLabel = (lang === 'ar' ? 'تعديل ' : 'Edit ') + name;
                  return <tr key={product.id} className="product-row border-t border-slate-100"
                    onClick={event => {
                      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey ||
                          (event.target as Element).closest('a,button,input,select,textarea,label,[role="button"],[contenteditable="true"]') ||
                          window.getSelection()?.toString()) return;
                      router.push(href);
                    }}>
                    <td className="p-3">
                      <Link prefetch={false} href={href} className="font-bold hover:underline"><bdi>{name}</bdi></Link>
                      <p className="text-xs text-slate-500">
                        {product.category.name[lang]} · {product.brand.name}
                      </p>
                    </td>
                    <td className="p-3">
                      {new Intl.NumberFormat(lang === 'ar' ? 'ar' : 'en-US', {
                        style: 'currency',
                        currency: 'USD',
                      }).format(
                        (product.variants?.representative?.priceUsdCents ?? product.priceUsdCents) / 100,
                      )}
                    </td>
                    <td className="p-3">
                      {stockLabel(
                        product.variants?.enabled
                          ? (product.variants.representative?.stockStatus ?? product.stockStatus)
                          : product.stockStatus,
                        lang,
                      )}{' '}
                      ·{' '}
                      {product.isActive
                        ? lang === 'ar'
                          ? 'ظاهر'
                          : 'Visible'
                        : lang === 'ar'
                          ? 'مخفي'
                          : 'Hidden'}
                      {product.variants?.enabled ? (lang === 'ar' ? ' · خيارات' : ' · Variants') : ''}
                    </td>
                    <td className="p-3">
                      <Link
                        prefetch={false}
                        href={href}
                        aria-label={editLabel}
                        title={editLabel}
                        className="inline-flex size-11 items-center justify-center rounded text-[#a34619]"
                      >
                        <Pencil aria-hidden="true" className="size-4" />
                      </Link>
                    </td>
                  </tr>;
                })}
              </tbody>
            </table>
            {!data.items.length && (
              <p className="p-8 text-center text-sm text-slate-500">
                {lang === 'ar' ? 'لا توجد منتجات تطابق التصفية.' : 'No products match these filters.'}
              </p>
            )}
          </div>
        )
      )}
      {!loading && !error && data && pages.show && (
        <PaginationControls page={page} totalPages={pages.lastPage} lang={lang} onPage={changePage} />
      )}
    </section>
  );
}
