'use client';

import { useEffect, useId, useState } from 'react';
import { attributeSourceStatus, type ProductDraft } from '@/lib/product-editor';
import { fetchAttributeReferences, type AttributeReference, type AttributeReferences } from '@/lib/attribute-references';
import type { AdminProduct, Language } from '@/types/api';

const copy = {
  en: { title: 'Structured specifications', note: 'The configured API deployment is verified before attribute changes are saved.', unavailable: 'Structured attributes are unavailable or incomplete in the product response.', createFirst: 'Create the product before editing its attributes.', empty: 'No structured attributes.', association: 'Association', definition: 'Definition', value: 'Value', show: 'Browse canonical attributes', hide: 'Hide canonical attributes', loading: 'Loading attributes…', error: 'Could not load attribute references.', retry: 'Retry', noReferences: 'No attribute pairs on this page.', previous: 'Previous', next: 'Next', page: 'Page', select: 'Add existing pair', selected: 'Selected', change: 'Use this value', newText: 'Add text-based attribute', text: 'Text-based attribute', nameAr: 'Arabic definition', nameEn: 'English definition (optional)', valueAr: 'Arabic value', valueEn: 'English value (optional)', allow: 'Allow the API to create missing definitions or values', allowNote: 'When unchecked, missing canonical records are rejected. Existing translations are not updated; conflicting English definition labels may be rejected.', remove: 'Remove', up: 'Move up', down: 'Move down' },
  ar: { title: 'المواصفات المنظمة', note: 'يتم التحقق من نسخة API المتصلة قبل حفظ تعديلات المواصفات.', unavailable: 'المواصفات المنظمة غير متاحة أو غير مكتملة في استجابة المنتج.', createFirst: 'أنشئ المنتج قبل تعديل مواصفاته.', empty: 'لا توجد مواصفات منظمة.', association: 'الارتباط', definition: 'التعريف', value: 'القيمة', show: 'استعراض المواصفات المعتمدة', hide: 'إخفاء المواصفات المعتمدة', loading: 'جارٍ تحميل المواصفات…', error: 'تعذّر تحميل مراجع المواصفات.', retry: 'إعادة المحاولة', noReferences: 'لا توجد أزواج مواصفات في هذه الصفحة.', previous: 'السابق', next: 'التالي', page: 'الصفحة', select: 'إضافة الزوج الموجود', selected: 'محدد', change: 'استخدام هذه القيمة', newText: 'إضافة مواصفة بالنص', text: 'مواصفة بالنص', nameAr: 'التعريف بالعربية', nameEn: 'التعريف بالإنجليزية (اختياري)', valueAr: 'القيمة بالعربية', valueEn: 'القيمة بالإنجليزية (اختياري)', allow: 'السماح للـAPI بإنشاء التعريفات أو القيم المفقودة', allowNote: 'عند عدم التفعيل تُرفض السجلات المفقودة. لا تُعدّل الترجمات الموجودة، وقد تُرفض الأسماء الإنجليزية المتعارضة.', remove: 'إزالة', up: 'نقل للأعلى', down: 'نقل للأسفل' },
} as const;

export default function ProductAttributesEditor({ product, draft, lang, onChange }: {
  product?: AdminProduct; draft: ProductDraft; lang: Language; onChange: (draft: ProductDraft) => void;
}) {
  const t = copy[lang];
  const panelId = useId();
  const status = product ? attributeSourceStatus(product) : 'unavailable';
  const editable = Boolean(product && status === 'ready');
  const attributes = draft.attributes ?? [];
  const setAttributes = (next: ProductDraft['attributes']) => onChange({ ...draft, attributes: next });
  function selectPair(item: AttributeReference) {
    const existing = attributes.find((attribute) => attribute.definitionId === item.definitionId);
    const labels = { valueId: item.valueId, valueAr: item.value.ar, valueEn: item.value.en ?? '' };
    if (existing) {
      setAttributes(attributes.map((attribute) => attribute === existing ? { ...attribute, ...labels } : attribute));
      return;
    }
    const original = product?.attributes?.find((attribute) => attribute.definitionId === item.definitionId);
    setAttributes([...attributes, { key: original?.id ?? crypto.randomUUID(), id: original?.id, definitionId: item.definitionId,
      nameAr: item.name.ar, nameEn: item.name.en ?? '', ...labels }]);
  }
  const move = (index: number, delta: number) => { const next = [...attributes]; const target = index + delta; if (target < 0 || target >= next.length) return; [next[index], next[target]] = [next[target], next[index]]; setAttributes(next); };
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [references, setReferences] = useState<AttributeReferences | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setLoading(true); setError(false);
      void fetchAttributeReferences(page, controller.signal).then((result) => {
        if (!controller.signal.aborted) setReferences(result);
      }).catch(() => { if (!controller.signal.aborted) setError(true); })
        .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    }, 0);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [open, page, attempt]);
  return <section className="rounded-xl border border-slate-200 p-4">
    <h3 className="font-bold">{t.title}</h3>
    <p role="note" className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{t.note}</p>
    <button type="button" aria-expanded={open} aria-controls={open ? panelId : undefined} onClick={() => { if (!open) { setLoading(true); setError(false); } setOpen(!open); }} className="mt-3 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold">{open ? t.hide : t.show}</button>
    {open && <div id={panelId} className="mt-3 space-y-3" aria-live="polite">
      {loading || (!references && !error) ? <p role="status">{t.loading}</p> : error ? <p role="alert">{t.error} <button type="button" onClick={() => { setLoading(true); setError(false); setAttempt((value) => value + 1); }} className="font-bold underline">{t.retry}</button></p> : references && <>
        {references.items.length ? <ul className="space-y-2">{references.items.map((item) => <li key={`${item.definitionId}:${item.valueId}`} className="rounded-lg border border-slate-200 p-3 text-sm">
          <p lang="ar" dir="auto">{item.name.ar}: {item.value.ar}</p>
          {(item.name.en || item.value.en) && <p lang="en" dir="auto">{item.name.en || '—'}: {item.value.en || '—'}</p>}
          <p className="mt-1 break-all text-xs text-slate-500">{t.definition}: <span dir="ltr">{item.definitionId}</span> · {t.value}: <span dir="ltr">{item.valueId}</span></p>
          {editable && <button type="button" aria-label={`${attributes.some((attribute) => attribute.definitionId === item.definitionId && attribute.valueId === item.valueId) ? t.selected : attributes.some((attribute) => attribute.definitionId === item.definitionId) ? t.change : t.select} — ${item.name.ar}: ${item.value.ar}`} disabled={(attributes.length >= 40 && !attributes.some((attribute) => attribute.definitionId === item.definitionId)) || attributes.some((attribute) => attribute.definitionId === item.definitionId && attribute.valueId === item.valueId)} onClick={() => selectPair(item)} className="mt-2 rounded border px-2 py-1 disabled:opacity-40">{attributes.some((attribute) => attribute.definitionId === item.definitionId && attribute.valueId === item.valueId) ? t.selected : attributes.some((attribute) => attribute.definitionId === item.definitionId) ? t.change : t.select}</button>}
        </li>)}</ul> : <p>{t.noReferences}</p>}
        <div className="flex flex-wrap items-center gap-3 text-sm"><button type="button" disabled={page <= 1} onClick={() => { setLoading(true); setPage((value) => value - 1); }} className="rounded border px-2 py-1 disabled:opacity-40">{t.previous}</button><span>{t.page} {references.pagination.page} / {Math.max(1, references.pagination.totalPages)}</span><button type="button" disabled={page >= references.pagination.totalPages || page >= 10000} onClick={() => { setLoading(true); setPage((value) => value + 1); }} className="rounded border px-2 py-1 disabled:opacity-40">{t.next}</button></div>
      </>}
    </div>}
    {!product && <p className="mt-3 text-sm text-slate-500">{t.createFirst}</p>}
    {product && status !== 'ready' && <p className="mt-3 text-sm text-slate-500">{t.unavailable}</p>}
    {editable && <div className="mt-4 space-y-3">
      {attributes.length ? <ul className="space-y-3">{attributes.map((attribute, index) => <li key={attribute.key} className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
        {attribute.definitionId && attribute.valueId ? <>{attribute.id && <button type="button" className="rounded border px-2 py-1" onClick={() => setAttributes(attributes.map((entry) => entry === attribute ? { ...entry, valueId: undefined, valueAr: '', valueEn: '' } : entry))}>{lang === 'ar' ? 'إدخال قيمة بالنص' : 'Enter a value by text'}</button>}<p lang="ar" dir="auto">{attribute.nameAr}: {attribute.valueAr}</p>{(attribute.nameEn || attribute.valueEn) && <p lang="en" dir="auto">{attribute.nameEn || '—'}: {attribute.valueEn || '—'}</p>}<p className="mt-2 break-all text-xs text-slate-500">{attribute.id && <>{t.association}: <span dir="ltr">{attribute.id}</span> · </>}{t.definition}: <span dir="ltr">{attribute.definitionId}</span> · {t.value}: <span dir="ltr">{attribute.valueId}</span></p></> : <div className="grid gap-2 sm:grid-cols-2"><p className="sm:col-span-2 font-semibold">{t.text}</p>{(['nameAr', 'nameEn', 'valueAr', 'valueEn'] as const).map((field) => <label key={field} className="block">{t[field]}<input aria-label={`${t[field]} ${index + 1}`} dir={field.endsWith('Ar') ? 'rtl' : 'ltr'} readOnly={Boolean(attribute.definitionId && field.startsWith('name'))} required={field.endsWith('Ar')} value={attribute[field]} maxLength={field.startsWith('name') ? 80 : 160} onChange={(event) => setAttributes(attributes.map((entry) => entry.key === attribute.key ? { ...entry, [field]: event.target.value } : entry))} className="mt-1 w-full rounded border border-slate-300 px-2 py-1" /></label>)}</div>}
        <div className="mt-2 flex flex-wrap gap-2"><button type="button" aria-label={`${t.up} ${index + 1}`} disabled={index === 0} onClick={() => move(index, -1)} className="rounded border px-2 py-1 disabled:opacity-40">↑</button><button type="button" aria-label={`${t.down} ${index + 1}`} disabled={index === attributes.length - 1} onClick={() => move(index, 1)} className="rounded border px-2 py-1 disabled:opacity-40">↓</button><button type="button" aria-label={`${t.remove} ${index + 1}`} onClick={() => setAttributes(attributes.filter((entry) => entry.key !== attribute.key))} className="rounded border px-2 py-1">{t.remove}</button></div>
      </li>)}</ul> : <p className="text-sm text-slate-500">{t.empty}</p>}
      <button type="button" disabled={attributes.length >= 40} onClick={() => setAttributes([...attributes, { key: crypto.randomUUID(), nameAr: '', nameEn: '', valueAr: '', valueEn: '' }])} className="rounded border px-3 py-2 text-sm disabled:opacity-40">{t.newText}</button>
      {attributes.some((attribute) => !attribute.valueId) && <div><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.attributeCreateMissing === true} onChange={(event) => onChange({ ...draft, attributeCreateMissing: event.target.checked })} />{t.allow}</label><p className="text-xs text-slate-500">{t.allowNote}</p></div>}
    </div>}
  </section>;
}
