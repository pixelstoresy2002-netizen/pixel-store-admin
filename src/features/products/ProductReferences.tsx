'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiRequest } from '@/lib/api';
import { recordId } from '@/lib/admin-routing';
import type { AdminProduct, Language, Pagination } from '@/types/api';
import type { ResourceRecord } from '@/lib/admin-resources';

type Product = Pick<AdminProduct, 'id' | 'name'>;
type Directory = { products: Product[]; tags: Map<string, Product[]>; incompleteTags: boolean };

async function readProducts(signal: AbortSignal): Promise<Directory> {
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
      for (const tag of row.useCaseTags) {
        if (!recordId.test(tag.id)) throw new Error('Invalid tag reference');
        const linked = tags.get(tag.id) ?? [];
        linked.push(product);
        tags.set(tag.id, linked);
      }
    }
    if (page >= data.pagination.totalPages) return { products: [...products.values()], tags, incompleteTags };
  }
  throw new Error('Product reference page limit exceeded');
}

export function useProductDirectory(enabled: boolean) {
  const [result, setResult] = useState<Directory | 'error' | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => void readProducts(controller.signal).then(
      data => { if (!controller.signal.aborted) setResult(data); },
      () => { if (!controller.signal.aborted) setResult('error'); },
    ), 0);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [enabled, attempt]);
  return { result, retry() { setResult(null); setAttempt(value => value + 1); } };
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
  return <div className="mt-2 text-sm">
    <strong>{ar ? 'المنتجات المرتبطة' : 'Linked products'}</strong>
    {count !== 0 && (!data || data === 'error') ? <ReferenceStatus directory={directory} lang={lang} /> : <>
      {linked.length > 0 && <ul>{linked.map(product => <li key={product.id}>
        <Link prefetch={false} className="inline-flex min-h-6 items-center py-1 underline pointer-coarse:min-h-11" href={'/products/' + product.id + '/edit?from=' + encodeURIComponent(from)}>
          <bdi>{productLabel(product, lang)}</bdi>
        </Link>
      </li>)}</ul>}
      {((count !== undefined && count !== linked.length) || (count === undefined && data && data !== 'error' && data.incompleteTags))
        ? <p>{ar ? 'تعذّر تحديد بعض المنتجات المرتبطة.' : 'Some linked products could not be resolved.'}</p>
        : !linked.length && <p>{ar ? 'لا توجد منتجات مرتبطة.' : 'No linked products.'}</p>}
    </>}
  </div>;
}
