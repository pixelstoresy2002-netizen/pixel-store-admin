'use client';

import { useEffect, useId, useState } from 'react';
import PaginationControls from '@/components/PaginationControls';
import { readProductUses, isSuitableUse } from '@/lib/product-uses';
import type { ResourceList } from '@/lib/admin-resources';
import type { AdminProduct, Language } from '@/types/api';

type Props = {
  lang: Language; categoryId: string; initialTags?: AdminProduct['useCaseTags']; creating?: boolean;
  value?: string[]; onChange: (value: string[]) => void;
};
type Result = Awaited<ReturnType<typeof readProductUses>>;

export default function ProductTagPicker(props: Props) {
  const [cache] = useState(() => new Map<number, ResourceList>());
  const [open, setOpen] = useState(false);
  return <UseChoices key={props.categoryId} {...props} cache={cache} open={open} onToggle={() => setOpen(!open)} />;
}

function UseChoices({ lang, categoryId, initialTags, creating, value, onChange, cache, open, onToggle }: Props & {
  cache: Map<number, ResourceList>; open: boolean; onToggle: () => void;
}) {
  const ar = lang === 'ar';
  const searchId = useId();
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [response, setResponse] = useState<{ key: string; data?: Result }>();
  const ids = value?.join(',') ?? '';
  const key = JSON.stringify([page, query, open, attempt]);
  const current = response?.key === key ? response : undefined;
  useEffect(() => {
    if (!categoryId || (!open && !ids)) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void readProductUses(categoryId, ids ? ids.split(',') : [], open ? page : 0, query, cache, controller.signal)
        .then(data => { if (!controller.signal.aborted) setResponse({ key, data }); })
        .catch(() => { if (!controller.signal.aborted) setResponse({ key }); });
    }, query ? 150 : 0);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [categoryId, ids, open, page, query, cache, key]);
  const label = ar ? 'الاستخدامات المناسبة' : 'Suitable Uses';
  return <fieldset className="min-w-0 space-y-2 rounded-xl border p-4">
    <legend className="px-1 font-bold">{label}</legend>
    <p className="text-sm">{ar ? 'اختاري الاستخدامات المناسبة لهذا المنتج.' : 'Choose suitable uses for this product.'}</p>
    {creating && <p className="text-sm text-slate-600">{ar ? 'يمكنك معاينة الاستخدامات هنا. لربطها، أنشئي المنتج أولاً ثم افتحيه للتعديل.' : 'Preview suitable uses here. To attach them, create the product and open it for editing.'}</p>}
    {!categoryId && <p role="status">{ar ? 'اختاري فئة المنتج أولاً لعرض الاستخدامات المناسبة.' : 'Choose a product category first to see suitable uses.'}</p>}
    {!value ? <p>{ar ? 'تعذّر التحقق من الاستخدامات المحفوظة.' : 'Saved product uses could not be verified.'}</p> : <>
      {!!value.length && <ul aria-label={ar ? 'الاستخدامات المحددة' : 'Selected uses'} className="space-y-1">
        {value.map(id => {
          const row = response?.data?.rows.get(id) ?? [...cache.values()].flatMap(batch => batch.items).find(item => item.id === id);
          const original = initialTags?.find(tag => tag.id === id)?.name;
          const name = String(row?.[ar ? 'nameAr' : 'nameEn'] || original?.[lang] || row?.nameAr || original?.ar || row?.nameEn || original?.en || (ar ? 'استخدام غير متاح' : 'Use unavailable'));
          const incompatible = categoryId && (row || current?.data?.complete) && !isSuitableUse(row, categoryId);
          return <li key={id} className="flex flex-wrap items-center gap-2 text-sm">
            <bdi>{name}</bdi>
            {incompatible && <span className="text-amber-800">{ar ? 'غير متاح لهذه الفئة. راجعي الفئة أو أزيلي هذا الاختيار.' : 'Unavailable for this category. Review the category or remove this selection.'}</span>}
            <button type="button" aria-label={(ar ? 'إزالة ' : 'Remove ') + name} className="rounded border px-2 py-1"
              onClick={() => onChange(value.filter(selected => selected !== id))}>{ar ? 'إزالة' : 'Remove'}</button>
          </li>;
        })}
      </ul>}
      {categoryId && <>
        <button type="button" aria-expanded={open} className="rounded border px-3 py-2" onClick={onToggle}>
          {open ? ar ? 'إغلاق القائمة' : 'Close list' : ar ? 'عرض الاستخدامات المناسبة' : 'Show suitable uses'}
        </button>
        {open && <label htmlFor={searchId} className="block text-sm">{ar ? 'بحث في الاستخدامات المناسبة' : 'Search suitable uses'}
          <input id={searchId} type="search" dir="auto" maxLength={120} value={query} className="mt-1 block w-full rounded border p-2"
            onKeyDown={event => { if (event.key === 'Enter') event.preventDefault(); }}
            onChange={event => { setQuery(event.target.value); setPage(1); }} />
        </label>}
        {(open || !!ids) && (!current ? <p role="status">{ar ? 'جارٍ التحقق من الاستخدامات…' : 'Checking product uses…'}</p> :
          !current.data ? <p role="alert">{ar ? 'تعذّر تحميل الاستخدامات.' : 'Could not load product uses.'}{' '}
            <button type="button" className="underline" onClick={() => { cache.clear(); setAttempt(n => n + 1); }}>{ar ? 'إعادة المحاولة' : 'Retry'}</button></p> :
          open && <>
            {current.data.items.length ? <ul>{current.data.items.map(row => {
              const checked = value.includes(row.id);
              return <li key={row.id}><label className="flex min-h-10 items-center gap-2 text-sm">
                <input type="checkbox" checked={checked} disabled={creating || (!checked && value.length >= 20)}
                  onChange={() => onChange(checked ? value.filter(id => id !== row.id) : [...value, row.id])} />
                <bdi>{String(row[ar ? 'nameAr' : 'nameEn'] || row.nameAr || row.nameEn)}</bdi>
              </label></li>;
            })}</ul> : <p>{query.trim() ? ar ? 'لا توجد استخدامات مطابقة للبحث.' : 'No uses match your search.'
              : ar ? 'لا توجد استخدامات مناسبة لهذه الفئة.' : 'No suitable uses for this category.'}</p>}
            <PaginationControls lang={lang} page={page} totalPages={current.data.totalPages} totalKnown={current.data.complete} onPage={setPage} />
          </>)}
      </>}
    </>}
  </fieldset>;
}
