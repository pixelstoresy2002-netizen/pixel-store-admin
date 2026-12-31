'use client';
import { searchHints } from '@/lib/search-hints';

import { useEffect, useState } from 'react';
import AdminSelect from '@/components/AdminSelect';
import PaginationControls from '@/components/PaginationControls';
import { apiRequest, queryString } from '@/lib/api';
import { selectorPageSize } from '@/lib/pagination';
import { recordId } from '@/lib/admin-routing';
import { productLabel } from './ProductReferences';
import type { AdminProduct, Language, Pagination } from '@/types/api';

type Product = Pick<AdminProduct, 'id' | 'name'>;
type Page = { items: Product[]; pagination: Pagination };

export default function ProductPicker({ value, lang, onChange }: {
  value: string; lang: Language; onChange: (id: string) => void;
}) {
  const ar = lang === 'ar';
  const [selection, setSelection] = useState<Product>();
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Page | 'error' | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    const params = queryString({ page, limit: selectorPageSize, sort: 'sku', order: 'asc', q: query.trim() || undefined });
    const timer = window.setTimeout(() => {
      void apiRequest<Page>('/api/admin/products?' + params, {}, controller.signal).then(({ data }) => {
        if (controller.signal.aborted) return;
        if (!Array.isArray(data?.items) || data.items.length > selectorPageSize || data.pagination?.page !== page ||
            !Number.isSafeInteger(data.pagination.totalPages) || data.pagination.totalPages < 0 ||
            !data.items.every(row => row && recordId.test(row.id) && typeof row.name?.ar === 'string' && typeof row.name.en === 'string')) {
          throw new Error('Invalid product selection page');
        }
        if (page > Math.max(1, data.pagination.totalPages)) setPage(Math.max(1, data.pagination.totalPages));
        else setResult(data);
      }).catch(() => { if (!controller.signal.aborted) setResult('error'); });
    }, query ? 180 : 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [page, query, attempt]);
  const label = ar ? 'المنتج' : 'Product';
  return <fieldset className="min-w-0 space-y-2">
    <legend className="text-sm font-semibold">{label} *</legend>
    {selection?.id === value && <p className="text-sm">{ar ? 'المنتج المختار' : 'Selected product'} · <bdi>{productLabel(selection, lang)}</bdi></p>}
    <label className="block text-sm">{ar ? 'بحث عن منتج' : 'Search products'}
      <input type="search" dir={lang === 'ar' ? 'rtl' : 'ltr'} placeholder={searchHints.products[lang]} value={query} maxLength={120} className="mt-1 block w-full max-w-80 rounded-lg border p-2"
        onKeyDown={event => { if (event.key === 'Enter') event.preventDefault(); }} onChange={event => {
        setResult(null); setPage(1); setQuery(event.target.value);
      }} />
    </label>
    {result === 'error' ? <p role="alert">{ar ? 'تعذّر تحميل المنتجات.' : 'Could not load products.'}{' '}
      <button type="button" className="underline" onClick={() => { setResult(null); setAttempt(n => n + 1); }}>{ar ? 'إعادة المحاولة' : 'Retry'}</button></p>
    : !result ? <p role="status">{ar ? 'جارٍ التحميل…' : 'Loading…'}</p> : <>
      {result.items.length ? <AdminSelect lang={lang} aria-label={label} value={result.items.some(row => row.id === value) ? value : ''}
        onChange={event => { const row = result.items.find(item => item.id === event.target.value); if (row) { setSelection(row); onChange(row.id); } }}>
        <option disabled value="">{ar ? 'اختر المنتج' : 'Select product'}</option>
        {result.items.map(row => <option key={row.id} value={row.id}>{productLabel(row, lang)}</option>)}
      </AdminSelect> : <p>{ar ? 'لا توجد منتجات مطابقة.' : 'No matching products.'}</p>}
      <PaginationControls lang={lang} page={page} totalPages={result.pagination.totalPages} onPage={next => { setResult(null); setPage(next); }} />
    </>}
  </fieldset>;
}
