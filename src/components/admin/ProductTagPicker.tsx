'use client';
import { searchHints } from '@/lib/search-hints';

import { useEffect, useId, useState } from 'react';
import PaginationControls from '@/components/PaginationControls';
import { readProductUses, isSuitableUse } from '@/lib/product-uses';
import { activeCategoryRoot } from '@/lib/category-tree';
import { selectorPageSize } from '@/lib/pagination';
import type { ResourceList } from '@/lib/admin-resources';
import type { AdminProduct, Language, ProductReferences } from '@/types/api';

type Props = {
  lang: Language; categoryId: string; initialTags?: AdminProduct['useCaseTags']; creating?: boolean;
  categories?: ProductReferences['categories']; value?: string[]; onChange: (value: string[]) => void;
};
type Result = Awaited<ReturnType<typeof readProductUses>>;

export default function ProductTagPicker(props: Props) {
  const [cache] = useState(() => new Map<number, ResourceList>());
  return <UseChoices key={props.categoryId} {...props} cache={cache} />;
}

function UseChoices({ lang, categoryId, categories, initialTags, creating, value, onChange, cache }: Props & {
  cache: Map<number, ResourceList>;
}) {
  const ar = lang === 'ar';
  const searchId = useId();
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewPage, setPreviewPage] = useState(1);
  const root = activeCategoryRoot(categories ?? [], categoryId);
  const previewRoot = previewOpen && root !== categoryId ? root : undefined;
  const [attempt, setAttempt] = useState(0);
  const [response, setResponse] = useState<{ key: string; data?: Result }>();
  const ids = value?.join(',') ?? '';
  const available = value !== undefined;
  const key = JSON.stringify([page, query, attempt, previewRoot]);
  const current = response?.key === key ? response : undefined;
  useEffect(() => {
    if (!categoryId || !available) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void readProductUses(categoryId, ids ? ids.split(',') : [], page, query, cache, controller.signal, previewRoot)
        .then(data => { if (!controller.signal.aborted) setResponse({ key, data }); })
        .catch(() => { if (!controller.signal.aborted) setResponse({ key }); });
    }, query ? 150 : 0);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [categoryId, ids, available, page, query, cache, key, previewRoot]);
  const label = ar ? 'الاستخدامات المناسبة' : 'Suitable Uses';
  return <fieldset className="min-w-0 space-y-1.5 rounded-xl border px-3 pb-2">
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
          if (!incompatible && current?.data?.items.some(item => item.id === id)) return null;
          return <li key={id} className="flex flex-wrap items-center gap-2 text-sm">
            <bdi>{name}</bdi>
            {incompatible && <span className="text-amber-800">{ar ? 'غير متاح لهذه الفئة. راجعي الفئة أو أزيلي هذا الاختيار.' : 'Unavailable for this category. Review the category or remove this selection.'}</span>}
            <button type="button" aria-label={(ar ? 'إزالة ' : 'Remove ') + name} className="rounded border px-2 py-1"
              onClick={() => onChange(value.filter(selected => selected !== id))}>{ar ? 'إزالة' : 'Remove'}</button>
          </li>;
        })}
      </ul>}
      {categoryId && <>
        {(response?.data?.searchable || query) && <label htmlFor={searchId} className="block w-full max-w-80 text-sm">{ar ? 'بحث في الاستخدامات المناسبة' : 'Search suitable uses'}
          <input id={searchId} placeholder={searchHints['use-case-tags'][lang]} type="search" dir={lang === 'ar' ? 'rtl' : 'ltr'} maxLength={120} value={query} className="mt-1 block w-full rounded border p-2"
            onKeyDown={event => { if (event.key === 'Enter') event.preventDefault(); }}
            onChange={event => { setQuery(event.target.value); setPage(1); }} />
        </label>}
        {!current ? <p role="status">{ar ? 'جارٍ التحقق من الاستخدامات…' : 'Checking product uses…'}</p> :
          !current.data ? <p role="alert">{ar ? 'تعذّر تحميل الاستخدامات.' : 'Could not load product uses.'}{' '}
            <button type="button" className="underline" onClick={() => { cache.clear(); setAttempt(n => n + 1); }}>{ar ? 'إعادة المحاولة' : 'Retry'}</button></p> :
          <>
            {current.data.items.length ? <ul className="flex flex-wrap gap-x-4 gap-y-1">{current.data.items.map(row => {
              const checked = value.includes(row.id);
              return <li key={row.id}><label className="flex min-h-10 items-center gap-2 text-sm">
                <input type="checkbox" checked={checked} disabled={creating || (!checked && value.length >= 20)}
                  onChange={() => onChange(checked ? value.filter(id => id !== row.id) : [...value, row.id])} />
                <bdi>{String(row[ar ? 'nameAr' : 'nameEn'] || row.nameAr || row.nameEn)}</bdi>
              </label></li>;
            })}</ul> : <p>{query.trim() ? ar ? 'لا توجد استخدامات مطابقة للبحث.' : 'No uses match your search.'
              : ar ? 'لا توجد استخدامات مناسبة لهذه الفئة.' : 'No suitable uses for this category.'}</p>}
            <PaginationControls lang={lang} page={page} totalPages={current.data.totalPages} totalKnown={current.data.complete} onPage={setPage} />
          </>}
        {root && root !== categoryId && <div className="text-sm">
          <button type="button" className="admin-action admin-action-secondary" aria-expanded={previewOpen}
            onClick={() => { setPreviewOpen(!previewOpen); setPreviewPage(1); }}>
            {ar ? 'معاينة استخدامات الفئة الرئيسية' : 'Preview main-category uses'}
          </button>
          {previewRoot && <div className="space-y-1 py-2">
            <p>{ar ? 'معاينة فقط. يمكن ربط هذه الاستخدامات بعد تفعيل توريث الفئات في الخادم.' : 'Preview only. These uses can be assigned once the server supports category inheritance.'}</p>
            {current?.data && <>
              {current.data.inherited.length ? <ul>{current.data.inherited.slice((previewPage-1)*selectorPageSize, previewPage*selectorPageSize).map(row =>
                <li key={row.id}><bdi>{String(row[ar ? 'nameAr' : 'nameEn'] || row.nameAr || row.nameEn)}</bdi></li>)}</ul> :
                <p>{ar ? 'لا توجد استخدامات إضافية من الفئة الرئيسية.' : 'No additional main-category uses.'}</p>}
              <PaginationControls page={previewPage} totalPages={Math.ceil(current.data.inherited.length / selectorPageSize)} lang={lang} onPage={setPreviewPage} />
            </>}
          </div>}
        </div>}
      </>}
    </>}
  </fieldset>;
}
