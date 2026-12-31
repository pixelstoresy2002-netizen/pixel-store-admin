'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import { CenteredDialog } from '@/components/CenteredDialog';
import { searchHints } from '@/lib/search-hints';
import { apiRequest } from '@/lib/api';
import { recordId } from '@/lib/admin-routing';
import type { AdminProduct, Language, Pagination } from '@/types/api';
import type { ResourceRecord } from '@/lib/admin-resources';

type Product = Pick<AdminProduct, 'id' | 'name'>;
type Directory = { products: Product[]; tags: Map<string, Product[]>; incompleteTags: boolean };

async function readProducts(signal: AbortSignal, checkTotal: boolean): Promise<Directory> {
  const products = new Map<string, Product>();
  const tags = new Map<string, Product[]>();
  let incompleteTags = false;
  for (let page = 1; page <= 10000; page++) {
    const { data } = await apiRequest<{ items: AdminProduct[]; pagination: Pagination }>(
      '/api/admin/products?limit=50&sort=sku&order=asc&page=' + page, {}, signal,
    );
    if (!Array.isArray(data?.items) || data.pagination?.page !== page ||
        !Number.isSafeInteger(data.pagination.totalPages) || data.pagination.totalPages < 0) {
      throw new Error('Invalid product reference page');
    }
    for (const row of data.items) {
      if (!recordId.test(row.id) || !row.name ||
          [row.name.ar, row.name.en].some(name => name != null && typeof name !== 'string')) {
        throw new Error('Invalid product reference');
      }
      if (products.has(row.id)) throw new Error('Product pagination changed');
      const product = { id: row.id, name: row.name };
      products.set(row.id, product);
      if (!Array.isArray(row.useCaseTags)) { incompleteTags = true; continue; }
      const seen = new Set<string>();
      for (const tag of row.useCaseTags) {
        if (!recordId.test(tag.id) || seen.has(tag.id)) throw new Error('Invalid tag reference');
        seen.add(tag.id);
        const linked = tags.get(tag.id) ?? [];
        linked.push(product);
        tags.set(tag.id, linked);
      }
    }
    if (page >= data.pagination.totalPages) {
      if (checkTotal && products.size !== data.pagination.total) throw new Error('Incomplete product directory');
      return { products: [...products.values()], tags, incompleteTags };
    }
  }
  throw new Error('Product reference page limit exceeded');
}

export function useProductDirectory(enabled: boolean, onDemand = false) {
  const [result, setResult] = useState<Directory | 'error' | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [expand, setExpand] = useState(false);
  const cache = useRef<Directory>(undefined);
  useEffect(() => {
    if (!enabled || (onDemand && !expand) || cache.current) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => void readProducts(controller.signal, onDemand).then(
      data => { if (!controller.signal.aborted) { cache.current = data; setResult(data); } },
      () => { if (!controller.signal.aborted) setResult('error'); },
    ), 0);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [enabled, attempt, onDemand, expand]);
  return { result, loadMore() { setExpand(true); }, retry() { cache.current = undefined; setResult(null); setAttempt(value => value + 1); } };
}

export function productLabel(product: Product, lang: Language) {
  const name = product.name[lang] || product.name[lang === 'ar' ? 'en' : 'ar'];
  return name || (lang === 'ar' ? 'اسم المنتج غير متاح' : 'Product name unavailable');
}

export function ReferenceStatus({ directory, lang }: { directory: ReturnType<typeof useProductDirectory>; lang: Language }) {
  const ar = lang === 'ar';
  if (directory.result === 'error') return <p role="alert">
    {ar ? 'تعذّر تحميل أسماء المنتجات.' : 'Could not load product names.'}{' '}
    <button type="button" className="underline" onClick={directory.retry}>{ar ? 'إعادة المحاولة' : 'Retry'}</button>
  </p>;
  if (!directory.result) return <p role="status">{ar ? 'جارٍ تحميل أسماء المنتجات…' : 'Loading product names…'}</p>;
  return null;
}

export function linkedCount(item: ResourceRecord) {
  const count = (item._count as { products?: number } | undefined)?.products;
  return typeof count === 'number' && Number.isSafeInteger(count) && count >= 0 ? count : undefined;
}

function normalizeName(value: string, lang: Language) {
  return value.trim().replace(/\s+/gu, ' ').toLocaleLowerCase(lang);
}

export function LinkedProducts({ item, directory, lang, from }: {
  item?: ResourceRecord; directory: ReturnType<typeof useProductDirectory>; lang: Language; from: string;
}) {
  const count = item && linkedCount(item);
  const hintId = useId();
  const data = directory.result;
  const linked = item && data && data !== 'error' ? data.tags.get(item.id) ?? [] : [];
  const ar = lang === 'ar';
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState('');
  const trigger = useRef<HTMLButtonElement>(null);
  const label = ar ? 'المنتجات المرتبطة' : 'Linked products';
  const name = String(item?.[ar ? 'nameAr' : 'nameEn'] || item?.nameAr || item?.nameEn || '');
  const amount = count?.toLocaleString(lang);
  const incomplete = data && data !== 'error' && (linked.length !== count || data.incompleteTags);
  const term = normalizeName(query, lang);
  const incompleteMessage = ar ? 'تعذّر التحقق من القائمة الكاملة للمنتجات المرتبطة.' : 'The complete list of linked products could not be verified.';
  const matches = linked.filter(product => normalizeName(productLabel(product, lang), lang).includes(term));
  return <div className="use-products-summary">
    <div>
      <p>{label} {item && <strong>{amount ?? '—'}</strong>}</p>
      {!item && <p id={hintId} className="resource-meta">{ar ? 'يمكنك عرض المنتجات بعد حفظ الاستخدام.' : 'Save this product use to view its linked products.'}</p>}
    </div>
    <button ref={trigger} type="button" disabled={!item} aria-haspopup={item ? 'dialog' : undefined}
      aria-describedby={item ? undefined : hintId} className="admin-action admin-action-primary"
      onClick={item ? () => { setQuery(''); setExpanded(true); if (count !== 0) directory.loadMore(); } : undefined}>
      {ar ? 'عرض المنتجات' : 'View products'}
    </button>
    {item && expanded && <CenteredDialog title={label} subtitle={[name, amount].filter(Boolean).join(' · ')}
      lang={lang} returnFocus={trigger} onClose={() => setExpanded(false)}>
      <input className="linked-product-search" type="search" dir={ar ? 'rtl' : 'ltr'} value={query}
        aria-label={ar ? 'بحث في المنتجات المرتبطة' : 'Search linked products'} placeholder={searchHints.products[lang]}
        onChange={event => setQuery(event.target.value)}
        onKeyDown={event => { if (event.key === 'Enter') event.preventDefault(); }} />
      <div className="linked-product-results">
        {count === 0 && !linked.length ? <p>{ar ? 'لا توجد منتجات مرتبطة.' : 'No linked products.'}</p> :
          data === 'error' ? <p role="alert">{incompleteMessage}{' '}
            <button type="button" className="underline" onClick={directory.retry}>{ar ? 'إعادة المحاولة' : 'Retry'}</button>
          </p> : !data ? <ReferenceStatus directory={directory} lang={lang} /> : <>
            {incomplete && <p role="status">{incompleteMessage}
              {' '}<button type="button" className="underline" onClick={directory.retry}>{ar ? 'إعادة المحاولة' : 'Retry'}</button>
            </p>}
            {matches.length ? <ul className="linked-product-rows">{matches.map(product => <li key={product.id}>
              <Link prefetch={false} className="admin-text-link" href={'/products/' + product.id + '/edit?from=' + encodeURIComponent(from)}>
                <bdi>{productLabel(product, lang)}</bdi>
              </Link>
            </li>)}</ul> : <p role="status">{ar ? 'لا توجد نتائج مطابقة في المنتجات المتاحة.' : 'No matching products in the available list.'}</p>}
          </>}
      </div>
    </CenteredDialog>}
  </div>;
}
