'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import PaginationControls from '@/components/PaginationControls';
import { selectorPageSize } from '@/lib/pagination';
import { apiRequest } from '@/lib/api';
import { recordId } from '@/lib/admin-routing';
import type { AdminProduct, Language, Pagination } from '@/types/api';
import type { ResourceRecord } from '@/lib/admin-resources';

type Product = Pick<AdminProduct, 'id' | 'name'>;
type Directory = { products: Product[]; tags: Map<string, Product[]>; incompleteTags: boolean; nextPage?: number };

async function readProducts(signal: AbortSignal, preview: boolean, previous?: Directory): Promise<Directory> {
  const products = new Map(previous?.products.map(row => [row.id, row]));
  const tags = new Map(Array.from(previous?.tags ?? [], ([id, rows]) => [id, [...rows]]));
  let incompleteTags = previous?.incompleteTags ?? false;
  for (let page = previous?.nextPage ?? 1; page <= 10000; page++) {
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
    if (page >= data.pagination.totalPages) return { products: [...products.values()], tags, incompleteTags };
    if (preview) return { products: [...products.values()], tags, incompleteTags, nextPage: page + 1 };
  }
  throw new Error('Product reference page limit exceeded');
}

export function useProductDirectory(enabled: boolean, preview = false) {
  const [result, setResult] = useState<Directory | 'error' | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [expand, setExpand] = useState(false);
  const cache = useRef<Directory>(undefined);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    if (cache.current && (!cache.current.nextPage || (preview && !expand))) return;
    const timer = window.setTimeout(() => void readProducts(controller.signal, preview && !expand, cache.current).then(
      data => { if (!controller.signal.aborted) { cache.current = data; setResult(data); } },
      () => { if (!controller.signal.aborted) setResult('error'); },
    ), 0);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [enabled, attempt, preview, expand]);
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

export function LinkedProducts({ item, directory, lang, from }: {
  item: ResourceRecord; directory: ReturnType<typeof useProductDirectory>; lang: Language; from: string;
}) {
  const count = linkedCount(item);
  const data = directory.result;
  const linked = data && data !== 'error' ? data.tags.get(item.id) ?? [] : [];
  const ar = lang === 'ar';
  const [expanded, setExpanded] = useState(false);
  const [page, setPage] = useState(1);
  const panelId = useId();
  const partial = !!(data && data !== 'error' && data.nextPage);
  const needsLookup = partial && (count === undefined || count > linked.length);
  const more = linked.length > 3 || needsLookup;
  const visible = expanded ? linked.slice((page-1)*selectorPageSize, page*selectorPageSize) : linked.slice(0,3);
  return <div className="mt-2 text-sm">
    <strong>{ar ? 'المنتجات المرتبطة' : 'Linked products'}{count !== undefined && <> ({count.toLocaleString(lang)})</>}</strong>
    {count !== 0 && (!data || data === 'error') ? <ReferenceStatus directory={directory} lang={lang} /> : <>
      <div id={panelId}>{visible.length > 0 && <ul className="linked-product-names">{visible.map(product => <li key={product.id}>
        <Link prefetch={false} className="inline-flex min-h-6 items-center py-1 underline pointer-coarse:min-h-11" href={'/products/' + product.id + '/edit?from=' + encodeURIComponent(from)}>
          <bdi>{productLabel(product, lang)}</bdi>
        </Link>
      </li>)}</ul>}
      {expanded && <PaginationControls lang={lang} page={page} onPage={setPage} totalPages={Math.ceil(linked.length / selectorPageSize)} />}
      {expanded && needsLookup && <p role="status">{ar ? 'جارٍ تحميل بقية المنتجات…' : 'Loading remaining products…'}</p>}
      </div>
      {(more || expanded) && <button type="button" className="admin-action admin-action-secondary" aria-controls={panelId} aria-expanded={expanded}
        onClick={() => { if (!expanded && needsLookup) directory.loadMore(); setPage(1); setExpanded(!expanded); }}>
        {expanded ? (ar ? 'عرض أقل' : 'Show less') : (ar ? 'عرض المنتجات المرتبطة' : 'View linked products')}
      </button>}
      {!partial && ((count !== undefined && count !== linked.length) || (count === undefined && data && data !== 'error' && data.incompleteTags))
        ? <p>{ar ? 'تعذّر تحديد بعض المنتجات المرتبطة.' : 'Some linked products could not be resolved.'}</p>
        : !linked.length && (count === 0 || !partial) && <p>{ar ? 'لا توجد منتجات مرتبطة.' : 'No linked products.'}</p>}
    </>}
  </div>;
}
