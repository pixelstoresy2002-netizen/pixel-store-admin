'use client';

import { selectorPageSize } from '@/lib/pagination';
import { isSelectableRoot } from '@/lib/category-tree';
import PaginationControls from '@/components/PaginationControls';
import { useEffect, useId, useState } from 'react';
import { fetchResource, type ResourceList, type ResourceRecord } from '@/lib/admin-resources';
import { useCategoryNames } from '@/hooks/use-category-names';
import { ApiError } from '@/lib/api';
import type { Language } from '@/types/api';

type Props = {
  lang: Language;
  multiple: boolean;
  selected: string[];
  categoryId?: string;
  onChange: (selected: string[]) => void;
};

// An unresolved ancestor must not turn a descendant into an eligible parent.
function eligibleParent(row: ResourceRecord, editingId: string, known: Map<string, ResourceRecord>) {
  const visited = new Set([editingId]);
  let current: ResourceRecord | undefined = row;
  while (current) {
    if (visited.has(current.id)) return false;
    visited.add(current.id);
    if (current.parentId === null) return true;
    current = known.get(String(current.parentId));
  }
  return undefined;
}

async function parentChoices(data: ResourceList, editingId: string, signal: AbortSignal) {
  const known = new Map(data.items.map(row => [row.id, row]));
  for (let page = 1; data.items.some(row => eligibleParent(row, editingId, known) === undefined); page++) {
    const parents = await fetchResource('categories', page, signal, undefined, 50);
    if (parents.pagination.page !== page) throw new Error('Unexpected category page');
    for (const row of parents.items) known.set(row.id, row);
    if (page >= parents.pagination.totalPages) break;
  }
  return { ...data, items: data.items.filter(row => eligibleParent(row, editingId, known)) };
}

async function readRootChoices(q: string, signal: AbortSignal) {
  const roots: ResourceRecord[] = [];
  const seen = new Set<string>();
  for (let source = 1; source <= 10000; source++) {
    const data = await fetchResource('categories', source, signal, { q, status: 'true', bannerKind: '' }, 50);
    if (data.pagination.page !== source) throw new Error('Unexpected category page');
    for (const row of data.items) {
      if (seen.has(row.id)) throw new Error('Category pagination changed');
      seen.add(row.id);
      if (isSelectableRoot(row)) roots.push(row);
    }
    if (source >= data.pagination.totalPages) return roots;
  }
  throw new Error('Category page limit exceeded');
}

export default function CategoryRelationshipPicker({ lang, multiple, selected, categoryId, onChange }: Props) {
  const ar = lang === 'ar';
  const label = multiple ? (ar ? 'الفئات الرئيسية' : 'Main categories') : (ar ? 'ضمن أي فئة؟ (اختياري)' : 'Parent category (optional)');
  const rootLabel = ar ? 'فئة رئيسية' : 'Main category';
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ data: ResourceList } | { error: unknown } | null>(null);
  const sourcePage = multiple ? 1 : page;

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      const request = multiple ? readRootChoices(query.trim(), controller.signal).then(roots => ({
        items: roots,
        pagination: { page: 1, limit: selectorPageSize, total: roots.length, totalPages: Math.ceil(roots.length / selectorPageSize) },
      })) : fetchResource('categories', sourcePage, controller.signal, { q: query.trim(), status: 'true', bannerKind: '' }, selectorPageSize)
        .then(data => categoryId ? parentChoices(data, categoryId, controller.signal) : data);
      void request
        .then((data) => { if (!controller.signal.aborted) setResult({ data }); })
        .catch((error: unknown) => { if (!controller.signal.aborted) setResult({ error }); });
    }, 180);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [open, query, sourcePage, attempt, categoryId, multiple]);

  function changePage(next: number) { if (!multiple) setResult(null); setPage(next); }
  const data = result && 'data' in result ? result.data : undefined;
  const known = useCategoryNames(selected.filter(id => !data?.items.some(item => item.id === id)));
  const category = (id: string) => data?.items.find(row => row.id === id) ?? known.get(id);
  const editable = selected.filter(id => !multiple || isSelectableRoot(category(id)));
  const retained = multiple ? selected.filter(id => (category(id) || known.has(id)) && !isSelectableRoot(category(id))) : [];
  function categoryName(id: string) {
    const row = category(id);
    return String(row?.[ar ? 'nameAr' : 'nameEn'] || row?.nameAr || row?.nameEn || (known.has(id) ? (ar ? 'فئة غير متاحة' : 'Category unavailable') : (ar ? 'جارٍ تحميل اسم الفئة…' : 'Loading category name…')));
  }
  const choices = multiple ? data?.items.slice((page-1)*selectorPageSize, page*selectorPageSize) : data?.items.filter(item => item.isActive);
  return <fieldset className="min-w-0 space-y-2 text-sm">
    <legend className="font-semibold">{label}</legend>
    {editable.length ? <ul>{editable.map((id) => {
      const name = categoryName(id);
      return <li key={id} className="flex flex-wrap items-center gap-2">
        <bdi className="break-all">{name}</bdi>
        {multiple && <button type="button" aria-label={`${ar ? 'إزالة' : 'Remove'} ${name}`} className="underline" onClick={() => onChange(selected.filter((value) => value !== id))}>{ar ? 'إزالة' : 'Remove'}</button>}
      </li>;
    })}</ul> : !selected.length && <p>{multiple ? (ar ? 'لا توجد فئات مرتبطة.' : 'No associated categories.') : rootLabel}</p>}
    {multiple && retained.length + editable.length < selected.length && <p role="status">{ar ? 'جارٍ تحميل الفئات المرتبطة…' : 'Loading associated categories…'}</p>}
    {!!retained.length && <details><summary>{ar ? 'علاقات مباشرة محفوظة' : 'Retained direct associations'} ({retained.length})</summary>
      <ul className="mt-1 text-sm">{retained.map(id => <li key={id}><bdi>{categoryName(id)}</bdi></li>)}</ul>
    </details>}
    <button type="button" aria-expanded={open} aria-controls={open ? panelId : undefined} className="rounded border px-3 py-1" onClick={() => { setResult(null); setOpen(!open); }}>
      {open ? (ar ? 'إغلاق القائمة' : 'Close category list') : (ar ? 'اختيار الفئة' : 'Choose category')}
    </button>
    {open && <div id={panelId} className="space-y-2">
      {!multiple && <label className="flex items-center gap-2"><input type="radio" name={panelId}
        checked={!selected.length} onChange={() => onChange([])} />{rootLabel}</label>}
      <label className="block">{multiple ? (ar ? 'بحث في الفئات الرئيسية' : 'Search main categories') : (ar ? 'بحث في الفئات الفعّالة' : 'Search active categories')}
        <input maxLength={120} value={query} dir="auto" onKeyDown={event => { if (event.key === 'Enter') event.preventDefault(); }}
          onChange={(event) => { setQuery(event.target.value); setResult(null); setPage(1); }} className="mt-1 block w-full rounded border p-2" />
      </label>
      {!result ? <p role="status">{ar ? 'جارٍ تحميل الفئات…' : 'Loading categories…'}</p> : 'error' in result ? <p role="alert">
        {result.error instanceof ApiError && result.error.status === 403 ? (ar ? 'تعذّر الوصول إلى الفئات.' : 'Access to categories was denied.') : (ar ? 'تعذّر تحميل الفئات.' : 'Could not load categories.')}
        {result.error instanceof ApiError && result.error.requestId && <> <bdi>{result.error.requestId}</bdi></>}
        <button className="ms-2 underline" type="button" onClick={() => { setResult(null); setAttempt(attempt + 1); }}>{ar ? 'إعادة المحاولة' : 'Retry'}</button>
      </p> : <>
        {choices?.length ? <ul>{choices.map((item) => {
          const checked = selected.includes(item.id);
          return <li key={item.id}><label className="flex items-center gap-2">
            <input type={multiple ? 'checkbox' : 'radio'} name={multiple ? undefined : panelId} checked={checked} disabled={multiple && !checked && selected.length >= 100}
              onChange={() => onChange(!multiple ? [item.id] : checked ? selected.filter((id) => id !== item.id) : [...selected, item.id])} />
            <bdi>{String(item[ar ? 'nameAr' : 'nameEn'] || item.nameAr || item.nameEn)}</bdi>
          </label></li>;
        })}</ul> : <p>{ar ? 'لا توجد فئات قابلة للاختيار في هذه الصفحة.' : 'No selectable categories on this page.'}</p>}
        <PaginationControls page={page} totalPages={result.data.pagination.totalPages} lang={lang} onPage={changePage} />
      </>}
    </div>}
  </fieldset>;
}
