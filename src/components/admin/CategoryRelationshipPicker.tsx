'use client';

import { useEffect, useId, useState } from 'react';
import { fetchResource, type ResourceList } from '@/lib/admin-resources';
import { ApiError } from '@/lib/api';
import type { Language } from '@/types/api';

type Props = {
  lang: Language;
  multiple: boolean;
  selected: string[];
  categoryId?: string;
  onChange: (selected: string[]) => void;
};

export default function CategoryRelationshipPicker({ lang, multiple, selected, categoryId, onChange }: Props) {
  const ar = lang === 'ar';
  const label = multiple ? (ar ? 'الفئات المرتبطة' : 'Associated categories') : (ar ? 'الفئة الأب' : 'Parent category');
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ data: ResourceList } | { error: unknown } | null>(null);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void fetchResource('categories', page, controller.signal, { q: query.trim(), status: 'true', bannerKind: '' })
        .then((data) => { if (!controller.signal.aborted) setResult({ data }); })
        .catch((error: unknown) => { if (!controller.signal.aborted) setResult({ error }); });
    }, 180);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [open, query, page, attempt]);

  function changePage(next: number) { setResult(null); setPage(next); }
  const data = result && 'data' in result ? result.data : undefined;
  const choices = data?.items.filter((item) => item.isActive === true && (!categoryId || (item.id !== categoryId && item.parentId !== categoryId)));
  return <fieldset className="min-w-0 space-y-2 text-sm">
    <legend className="font-semibold">{label}</legend>
    {selected.length ? <ul>{selected.map((id) => {
      const row = data?.items.find((item) => item.id === id);
      const name = row ? String(row[ar ? 'nameAr' : 'nameEn']) : id;
      return <li key={id} className="flex flex-wrap items-center gap-2">
        <bdi className="break-all">{name}</bdi>
        <button type="button" aria-label={`${ar ? 'إزالة' : 'Remove'} ${name}`} className="underline" onClick={() => onChange(selected.filter((value) => value !== id))}>{ar ? 'إزالة' : 'Remove'}</button>
      </li>;
    })}</ul> : <p>{multiple ? (ar ? 'لا توجد فئات مرتبطة.' : 'No associated categories.') : (ar ? 'فئة رئيسية' : 'Top-level category')}</p>}
    <button type="button" aria-expanded={open} aria-controls={open ? panelId : undefined} className="rounded border px-3 py-1" onClick={() => { setResult(null); setOpen(!open); }}>
      {open ? (ar ? 'إغلاق القائمة' : 'Close category list') : (ar ? 'اختيار الفئة' : 'Choose category')}
    </button>
    {open && <div id={panelId} className="space-y-2">
      <label className="block">{ar ? 'بحث في الفئات الفعّالة' : 'Search active categories'}
        <input maxLength={120} value={query} dir="auto" onChange={(event) => { setQuery(event.target.value); changePage(1); }} className="mt-1 block w-full rounded border p-2" />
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
            <bdi>{String(item[ar ? 'nameAr' : 'nameEn'])}</bdi><bdi className="text-xs text-slate-500">{String(item.slug)}</bdi>
          </label></li>;
        })}</ul> : <p>{ar ? 'لا توجد فئات قابلة للاختيار في هذه الصفحة.' : 'No selectable categories on this page.'}</p>}
        <div className="flex items-center gap-2">
          <button type="button" disabled={page <= 1} onClick={() => changePage(page - 1)} className="rounded border px-2 disabled:opacity-40">{ar ? 'السابق' : 'Previous'}</button>
          <span>{page}/{Math.max(1, result.data.pagination.totalPages)}</span>
          <button type="button" disabled={page >= Math.min(10000, result.data.pagination.totalPages)} onClick={() => changePage(page + 1)} className="rounded border px-2 disabled:opacity-40">{ar ? 'التالي' : 'Next'}</button>
        </div>
      </>}
    </div>}
  </fieldset>;
}
