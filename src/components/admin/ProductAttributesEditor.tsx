'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';
import OrderControls from '@/components/OrderControls';
import { attributeSourceStatus, type AttributeDraft, type ProductDraft } from '@/lib/product-editor';
import { laptopFieldFor, laptopFields, laptopKeys, specificationIdentity, type LaptopField } from '@/lib/product-specifications';
import type { AdminProduct, Language } from '@/types/api';

const action = 'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold disabled:opacity-40';
const input = 'mt-1 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm';
const fields = {
  nameAr: ['اسم المواصفة بالعربية', 'Arabic specification name'], valueAr: ['القيمة بالعربية', 'Arabic value'],
  nameEn: ['الاسم بالإنجليزية (اختياري)', 'English name (optional)'], valueEn: ['القيمة بالإنجليزية (اختياري)', 'English value (optional)'],
} as const;
const errors = {
  required: ['أدخل اسم المواصفة وقيمتها بالعربية.', 'Enter the Arabic specification name and value.'],
  duplicate: ['هذه المواصفة مضافة بالفعل. عدّل القيمة الموجودة.', 'This specification is already attached. Edit the existing value.'],
};
export default function ProductAttributesEditor({ product, draft, lang, onChange }: {
  product?: AdminProduct; draft: ProductDraft; lang: Language; onChange: (draft: ProductDraft) => void;
}) {
  const ar = lang === 'ar';
  const canEdit = !product || attributeSourceStatus(product) === 'ready';
  const attributes = draft.attributes ?? [];
  const pending = draft.pendingSpecification;
  const editing = pending && attributes.some(row => row.key === pending.key);
  const [error, setError] = useState<keyof typeof errors>();
  const sectionId = useId();
  const nameInput = useRef<HTMLInputElement>(null);
  const returnFocus = useRef<HTMLButtonElement | null>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (pending?.key) nameInput.current?.focus();
    else if (returnFocus.current) {
      (returnFocus.current.isConnected ? returnFocus.current : addButton.current)?.focus();
      returnFocus.current = null;
    }
  }, [pending?.key]);

  function open(row: AttributeDraft, trigger: HTMLButtonElement) {
    returnFocus.current = trigger;
    setError(undefined);
    onChange({ ...draft, pendingSpecification: { ...row } });
  }
  function finish(next: AttributeDraft[]) {
    setError(undefined);
    onChange({ ...draft, pendingSpecification: undefined, attributes: next, attributeCreateMissing: next.some(row => !row.valueId) });
  }
  function apply() {
    if (!pending) return;
    const { key, nameAr, valueAr, nameEn, valueEn } = pending;
    if (!nameAr.trim() || !valueAr.trim()) { setError('required'); return; }
    const name = specificationIdentity(nameAr);
    const original = product?.attributes?.find(row => pending.id ? row.id === pending.id :
      specificationIdentity(row.name.ar) === name && !attributes.some(current => current.id === row.id));
    const device = laptopFieldFor(nameAr, nameEn);
    if (attributes.some(row => row.key !== key && specificationIdentity(row.nameAr) === name) ||
        (device && draft.laptopSpecs?.[device] && (!original || laptopFieldFor(original.name.ar, original.name.en ?? '') !== device))) {
      setError('duplicate'); return;
    }
    const sameName = original && name === specificationIdentity(original.name.ar) && (!nameEn.trim() || nameEn.trim() === original.name.en);
    const sameValue = original && specificationIdentity(valueAr) === specificationIdentity(original.value.ar) && (!valueEn.trim() || valueEn.trim() === original.value.en);
    const row: AttributeDraft = { key, nameAr: nameAr.trim(), nameEn: nameEn.trim(), valueAr: valueAr.trim(), valueEn: valueEn.trim() };
    if (original) {
      row.id = original.id;
      if (sameName) {
        row.definitionId = original.definitionId; row.nameAr = original.name.ar; row.nameEn = original.name.en ?? '';
        if (sameValue) { row.valueId = original.valueId; row.valueAr = original.value.ar; row.valueEn = original.value.en ?? ''; }
      } else row.replaceByText = true;
    }
    finish(editing ? attributes.map(current => current.key === key ? row : current) : [...attributes, row]);
  }
  function move(from: number, direction: -1 | 1) {
    const next = [...attributes];
    const to = from + direction;
    if (to < 0 || to >= next.length) return;
    [next[from], next[to]] = [next[to], next[from]];
    finish(next);
  }
  const savedFields = laptopKeys.filter(key => product?.laptopSpecs?.[key] && draft.laptopSpecs);
  const owner = (key: LaptopField) => attributes.find(row => laptopFieldFor(row.nameAr, row.nameEn) === key);
  const categoryChanged = product && draft.categoryId !== product.category?.id;
  function savedValue(key: LaptopField, grouped = false) {
    const label = laptopFields[key][lang];
    const value = draft.laptopSpecs?.[key] ?? '';
    const row = grouped ? owner(key) : undefined;
    const repeated = row && specificationIdentity(ar ? row.valueAr : row.valueEn || row.valueAr) === specificationIdentity(value);
    return <details key={key} className="min-w-0 rounded-lg bg-slate-50 px-3 py-2 text-sm">
      <summary className="cursor-pointer break-words"><strong>{grouped ? ar ? 'قيمة محفوظة أيضاً' : 'Also saved on this product' : label}</strong>
        {!repeated && <>{' · '}<bdi>{value || (ar ? 'فارغة' : 'Empty')}</bdi></>}</summary>
      {categoryChanged ? <p className="mt-2">{ar ? 'ستُحفظ هذه القيمة عند تغيير الفئة.' : 'This value is retained when changing category.'}</p> :
        <label className="mt-2 block">{label}<input dir="auto" className={input} value={value} maxLength={200} onChange={event => {
          if (draft.laptopSpecs) onChange({ ...draft, laptopSpecs: { ...draft.laptopSpecs, [key]: event.target.value || null } });
        }} /></label>}
    </details>;
  }

  return <section aria-labelledby={sectionId} className="min-w-0 space-y-3 rounded-xl border border-slate-200 p-4">
    <h3 id={sectionId} className="font-bold">{ar ? 'مواصفات المنتج' : 'Product specifications'}</h3>
    {!product && <p className="text-sm text-slate-600">{ar ? 'يمكن تحضير المواصفات هنا. حفظها متاح بعد إنشاء المنتج فقط.' : 'You can draft specifications here. Saving them requires an existing product.'}</p>}
    {!canEdit && <p role="status">{ar ? 'تعذّر تحميل المواصفات الحالية للتعديل.' : 'Existing specifications could not be loaded for editing.'}</p>}
    {canEdit && !attributes.length && !savedFields.length && !pending && <p className="text-sm text-slate-500">{ar ? 'لا توجد مواصفات مضافة.' : 'No specifications added.'}</p>}
    {attributes.length > 0 && canEdit && <ol className="space-y-2">{attributes.map((row, index) => {
      const name = ar ? row.nameAr : row.nameEn || row.nameAr;
      return <li key={row.key} className="min-w-0 space-y-2 rounded-lg border border-slate-200 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="min-w-0 break-words"><strong dir="auto">{name}</strong>{' · '}<bdi>{ar ? row.valueAr : row.valueEn || row.valueAr}</bdi></p>
          <fieldset disabled={Boolean(pending)} className="flex min-w-0 flex-wrap items-center gap-2">
            <button type="button" className={action} aria-label={(ar ? 'تعديل ' : 'Edit ') + name} onClick={e => open(row, e.currentTarget)}>{ar ? 'تعديل' : 'Edit'}</button>
            <OrderControls index={index} count={attributes.length} up={(ar ? 'نقل للأعلى ' : 'Move up ') + (index + 1)} down={(ar ? 'نقل للأسفل ' : 'Move down ') + (index + 1)} onMove={direction => move(index, direction)} />
            <button type="button" className={action} aria-label={(ar ? 'إزالة ' : 'Remove ') + name} onClick={() => { finish(attributes.filter(entry => entry !== row)); addButton.current?.focus(); }}><Trash2 size={16} /></button>
          </fieldset>
        </div>
        {savedFields.filter(key => owner(key) === row).map(key => savedValue(key, true))}
      </li>;
    })}</ol>}
    {savedFields.filter(key => !owner(key)).map(key => savedValue(key))}
    {canEdit && !pending && <button type="button" ref={addButton} className={action} disabled={attributes.length >= 40}
      onClick={e => open({ key: crypto.randomUUID(), nameAr: '', valueAr: '', nameEn: '', valueEn: '' }, e.currentTarget)}>{ar ? 'إضافة مواصفة' : 'Add specification'}</button>}
    {canEdit && pending && <div className="space-y-3 rounded-lg bg-slate-50 p-3" onKeyDown={e => {
      if (e.key === 'Escape') { e.preventDefault(); finish(attributes); }
      if (e.key === 'Enter' && e.target instanceof HTMLInputElement && !e.nativeEvent.isComposing) { e.preventDefault(); apply(); }
    }}>
      <div className="grid min-w-0 gap-3 sm:grid-cols-2">{(Object.keys(fields) as (keyof typeof fields)[]).map(field =>
        <label key={field} className="min-w-0 text-sm font-semibold">{fields[field][ar ? 0 : 1]}
          <input className={input} ref={field === 'nameAr' ? nameInput : undefined} dir={field.endsWith('Ar') ? 'rtl' : 'ltr'}
            aria-required={field.endsWith('Ar')} aria-describedby={error ? sectionId + '-error' : undefined}
            maxLength={field.startsWith('name') ? 80 : 160} value={pending[field]} onChange={e => {
              setError(undefined); onChange({ ...draft, pendingSpecification: { ...pending, [field]: e.target.value } });
            }} />
        </label>)}</div>
      {error && <p id={sectionId + '-error'} role="alert" className="text-sm text-red-700">{errors[error][ar ? 0 : 1]}</p>}
      <div className="flex flex-wrap gap-2"><button type="button" className={action} onClick={apply}>
        {editing ? ar ? 'تطبيق التعديل' : 'Apply changes' : ar ? 'إضافة' : 'Add'}</button>
        <button type="button" className={action} onClick={() => finish(attributes)}>{ar ? 'إلغاء' : 'Cancel'}</button></div>
    </div>}
  </section>;
}
