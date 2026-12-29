'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Trash2 } from 'lucide-react';
import PaginationControls from '@/components/PaginationControls';
import { attributeSourceStatus, type ProductDraft } from '@/lib/product-editor';
import type { AttributeReference, AttributeReferences } from '@/lib/attribute-references';
import { emptyLaptop, laptopFieldFor, laptopFields, laptopKeys, specificationPage, type LaptopField } from '@/lib/product-specifications';
import type { AdminProduct, Language } from '@/types/api';

const action = 'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold disabled:opacity-40';
const input = 'mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm';
const fields = {
  nameAr: ['اسم المواصفة بالعربية', 'Arabic specification name'], nameEn: ['الاسم بالإنجليزية (اختياري)', 'English name (optional)'],
  valueAr: ['القيمة بالعربية', 'Arabic value'], valueEn: ['القيمة بالإنجليزية (اختياري)', 'English value (optional)'],
} as const;

export default function ProductAttributesEditor({ product, draft, lang, onChange }: {
  product?: AdminProduct; draft: ProductDraft; lang: Language; onChange: (draft: ProductDraft) => void;
}) {
  const ar = lang === 'ar';
  const canEdit = !product || attributeSourceStatus(product) === 'ready';
  const canEditDevice = !product || draft.laptopSpecs !== undefined;
  const attributes = draft.attributes ?? [];
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState<AttributeReferences | null>(null);
  const [error, setError] = useState(false);
  const [addedDevice, setAddedDevice] = useState<LaptopField[]>([]);
  const cache = useRef(new Map<number, AttributeReferences>());
  const panelId = useId();
  useEffect(() => {
    if (!open || !canEdit) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void specificationPage(page, query, controller.signal, cache.current).then(result => {
        if (!controller.signal.aborted) setData(result);
      }).catch(() => { if (!controller.signal.aborted) setError(true); });
    }, query.trim() ? 200 : 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [open, canEdit, page, query, attempt]);
  function resetResult() { setData(null); setError(false); }
  function update(next: typeof attributes) {
    onChange({ ...draft, attributes: next, attributeCreateMissing: next.some(row => !row.valueId) });
  }
  function choose(item: AttributeReference) {
    const row = attributes.find(entry => entry.definitionId === item.definitionId);
    const original = product?.attributes?.find(entry => entry.definitionId === item.definitionId);
    const entry = { key: row?.key ?? original?.id ?? crypto.randomUUID(), id: row?.id ?? original?.id,
      definitionId: item.definitionId, valueId: item.valueId, nameAr: item.name.ar, nameEn: item.name.en ?? '',
      valueAr: item.value.ar, valueEn: item.value.en ?? '' };
    update(row ? attributes.map(attribute => attribute === row ? entry : attribute) : [...attributes, entry]);
  }
  function move(from: number, to: number) {
    if (to < 0 || to >= attributes.length) return;
    const next = [...attributes];
    [next[from], next[to]] = [next[to], next[from]];
    update(next);
  }
  function deviceInput(key: LaptopField) {
    return <label key={key} className="block text-sm font-semibold">{laptopFields[key][lang]}
      <input dir="auto" className={input} value={draft.laptopSpecs?.[key] ?? ''} maxLength={200}
        onChange={event => {
          const specs = { ...emptyLaptop, ...draft.laptopSpecs, [key]: event.target.value || null };
          onChange({ ...draft, laptopSpecs: !product?.laptopSpecs && !Object.values(specs).some(Boolean) ? null : specs });
        }} />
    </label>;
  }
  const deviceUsed = (key: LaptopField) => Boolean(draft.laptopSpecs?.[key] || product?.laptopSpecs?.[key] || addedDevice.includes(key));
  const fieldOwner = (key: LaptopField) => attributes.find(row => laptopFieldFor(row.nameAr, row.nameEn) === key);
  const separateDevice = laptopKeys.filter(key => deviceUsed(key) && !fieldOwner(key));
  return <section className="space-y-3 rounded-xl border border-slate-200 p-4">
    <h3 className="font-bold">{ar ? 'مواصفات المنتج' : 'Product specifications'}</h3>
    {!product && <p className="text-sm text-slate-600">{ar ? 'يمكن تحضير المواصفات هنا. حفظها متاح بعد إنشاء المنتج فقط.' : 'You can draft specifications here. Saving them requires an existing product.'}</p>}
    {!canEdit && <p role="status">{ar ? 'تعذّر تحميل المواصفات الحالية للتعديل.' : 'Existing specifications could not be loaded for editing.'}</p>}
    {canEdit && attributes.length > 0 && <ol className="space-y-2">{attributes.map((row, i) => {
      const key = laptopFieldFor(row.nameAr, row.nameEn);
      const isPair = Boolean(row.valueId);
      return <li key={row.key} className="space-y-2 rounded-lg border border-slate-200 p-3">
        {isPair ? <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p><strong dir="auto">{ar ? row.nameAr : row.nameEn || row.nameAr}</strong>{' · '}<bdi>{ar ? row.valueAr : row.valueEn || row.valueAr}</bdi></p>
          <button type="button" className={action} onClick={() => {
            if (row.id) update(attributes.map(entry => entry === row ? { ...entry, valueId: undefined, valueAr: '', valueEn: '' } : entry));
            else { resetResult(); setQuery(row.nameAr); setPage(1); setOpen(true); }
          }}>{ar ? 'تغيير القيمة' : 'Change value'}</button>
        </div> : <div className="grid gap-2 sm:grid-cols-2">{(Object.keys(fields) as (keyof typeof fields)[]).map(field => <label key={field} className="text-sm">
          {fields[field][ar ? 0 : 1]}<input className={input} aria-label={fields[field][ar ? 0 : 1] + ' ' + (i + 1)}
            dir={field.endsWith('Ar') ? 'rtl' : 'ltr'} maxLength={field.startsWith('name') ? 80 : 160}
            required={field.endsWith('Ar')} readOnly={Boolean(row.definitionId && field.startsWith('name'))} value={row[field]}
            onChange={event => update(attributes.map(entry => entry === row ? { ...entry, [field]: event.target.value } : entry))} />
        </label>)}</div>}
        {key && fieldOwner(key) === row && deviceUsed(key) && <details><summary className="cursor-pointer text-sm font-semibold">
          {ar ? 'توجد قيمة محفوظة أيضاً في بيانات الجهاز' : 'Also recorded in device details'}
        </summary><p className="my-2 text-sm">{ar ? 'يمكن تعديل قيمة الجهاز أو إفراغها بشكل مستقل.' : 'Edit or clear the device value independently.'}</p>{deviceInput(key)}</details>}
        <div className="flex gap-2">
          <button className={action} type="button" aria-label={(ar ? 'نقل للأعلى ' : 'Move up ') + (i + 1)} disabled={!i} onClick={() => move(i, i - 1)}><ChevronUp size={16} /></button>
          <button className={action} type="button" aria-label={(ar ? 'نقل للأسفل ' : 'Move down ') + (i + 1)} disabled={i === attributes.length - 1} onClick={() => move(i, i + 1)}><ChevronDown size={16} /></button>
          <button className={action} type="button" aria-label={(ar ? 'إزالة ' : 'Remove ') + (i + 1)} onClick={() => update(attributes.filter(entry => entry !== row))}><Trash2 size={16} /></button>
        </div>
      </li>;
    })}</ol>}
    {separateDevice.length > 0 && <div className="grid gap-3 sm:grid-cols-2">{separateDevice.map(deviceInput)}</div>}
    {canEdit && !attributes.length && !separateDevice.length && <p className="text-sm text-slate-500">{ar ? 'لا توجد مواصفات مضافة.' : 'No specifications added.'}</p>}
    {(canEdit || canEditDevice) && <button type="button" className={action} aria-expanded={open} aria-controls={open ? panelId : undefined}
      onClick={() => { if (!open) resetResult(); setOpen(!open); }}>{open ? ar ? 'إغلاق القائمة' : 'Close picker' : ar ? 'إضافة مواصفة' : 'Add specification'}</button>}
    {open && <div id={panelId} className="space-y-3 rounded-lg bg-slate-50 p-3">
      {canEdit && <>
        <label className="block text-sm font-semibold">{ar ? 'ابحث بالاسم أو القيمة' : 'Search by name or value'}
          <input type="search" className={input} value={query} onChange={event => { resetResult(); setPage(1); setQuery(event.target.value); }} /></label>
        {error ? <p role="alert">{ar ? 'تعذّر تحميل المواصفات.' : 'Could not load specifications.'}{' '}
          <button type="button" className={action} onClick={() => { resetResult(); setAttempt(n => n + 1); }}>{ar ? 'إعادة المحاولة' : 'Retry'}</button></p>
          : !data ? <p role="status">{ar ? 'جارٍ التحميل…' : 'Loading…'}</p>
          : <>{data.items.length ? <ul className="max-h-72 divide-y overflow-y-auto">{data.items.map(item => {
            const existing = attributes.find(row => row.definitionId === item.definitionId);
            const device = laptopFieldFor(item.name.ar, item.name.en ?? '');
            const typed = attributes.some(row => !row.definitionId && row.nameAr.trim().normalize('NFC') === item.name.ar.trim().normalize('NFC'));
            const attached = existing?.valueId === item.valueId;
            const hasDevice = !existing && device && Boolean(draft.laptopSpecs?.[device]);
            const label = (item.name[lang] || item.name.ar) + ' · ' + (item.value[lang] || item.value.ar);
            return <li key={item.definitionId + ':' + item.valueId} className="flex items-center justify-between gap-2 py-2 text-sm">
              <bdi>{label}</bdi>{attached || hasDevice || typed ? <span>{typed ? ar ? 'قيد التعديل' : 'Being edited' : hasDevice ? ar ? 'ضمن حقول الجهاز' : 'In device fields' : ar ? 'مضاف' : 'Added'}</span> :
                <button type="button" className={action} aria-label={(existing ? ar ? 'تغيير' : 'Change' : ar ? 'إضافة' : 'Add') + ' — ' + label}
                  disabled={!existing && attributes.length >= 40} onClick={() => choose(item)}>{existing ? ar ? 'تغيير' : 'Change' : ar ? 'إضافة' : 'Add'}</button>}
            </li>;
          })}</ul> : <p>{ar ? 'لا توجد نتائج.' : 'No matching specifications.'}</p>}
            <PaginationControls page={page} totalPages={data.pagination.totalPages} lang={lang} onPage={next => { resetResult(); setPage(next); }} />
          </>}
        <button type="button" className={action} disabled={attributes.length >= 40}
          onClick={() => { update([...attributes, { key: crypto.randomUUID(), nameAr: '', nameEn: '', valueAr: '', valueEn: '' }]); setOpen(false); }}>
          {ar ? 'كتابة مواصفة جديدة' : 'Enter a new specification'}</button>
      </>}
      {canEditDevice && laptopKeys.some(key => !fieldOwner(key) && !deviceUsed(key)) && <details>
        <summary className="cursor-pointer text-sm font-semibold">{ar ? 'حقول الجهاز' : 'Device fields'}</summary>
        <div className="mt-2 flex flex-wrap gap-2">{laptopKeys.filter(key => !fieldOwner(key) && !deviceUsed(key)).map(key =>
          <button type="button" className={action} key={key} onClick={() => { setAddedDevice(keys => [...keys, key]); setOpen(false); }}>{laptopFields[key][lang]}</button>)}</div>
      </details>}
    </div>}
  </section>;
}
