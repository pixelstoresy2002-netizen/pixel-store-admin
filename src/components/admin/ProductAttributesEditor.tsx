'use client';

import { attributeSourceStatus, type AttributeDraft, type ProductDraft } from '@/lib/product-editor';
import type { AdminProduct, Language } from '@/types/api';

const input = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#e86930] focus:ring-2 focus:ring-[#e86930]/20';
const normalize = (value: string) => value.trim().replace(/\s+/gu, ' ').toLocaleLowerCase('en-US');

const copy = {
  en: { title: 'Structured specifications', description: 'These are informational product attributes, separate from selectable variants. Arabic names and values are required.', add: 'Add attribute', remove: 'Remove association', nameAr: 'Arabic name', nameEn: 'English name', valueAr: 'Arabic value', valueEn: 'English value', createFirst: 'Create the basic product first; attributes are saved only through a later product PATCH.', unavailable: 'The connected API did not return structured attributes. Editing is unavailable; other product changes remain safe.', malformed: 'The API returned incomplete or malformed attribute references. Refresh before editing attributes.', shared: 'Existing definition and value IDs are read only. English labels on shared records cannot be edited here. New Arabic names or values may create shared records; matching records keep their existing labels.', detached: 'Removing a row detaches it from this product. Shared definitions and values remain stored.' },
  ar: { title: 'المواصفات المنظمة', description: 'هذه مواصفات معلوماتية منفصلة عن خيارات المنتج. الاسم والقيمة بالعربية مطلوبان.', add: 'إضافة مواصفة', remove: 'إزالة الارتباط', nameAr: 'الاسم بالعربية', nameEn: 'الاسم بالإنجليزية', valueAr: 'القيمة بالعربية', valueEn: 'القيمة بالإنجليزية', createFirst: 'أنشئ المنتج الأساسي أولاً؛ تُحفظ المواصفات لاحقاً عبر تحديث المنتج.', unavailable: 'لم تُرجع واجهة API المواصفات المنظمة. تعديلها غير متاح، ويمكن حفظ تغييرات المنتج الأخرى.', malformed: 'أرجعت واجهة API مراجع مواصفات ناقصة أو غير صالحة. حدّث المنتج قبل تعديل المواصفات.', shared: 'معرّفات الأسماء والقيم المشتركة للقراءة فقط. لا يمكن تعديل تسمياتها الإنجليزية هنا. قد تنشئ الأسماء أو القيم العربية الجديدة سجلات مشتركة، وتحتفظ السجلات المطابقة بتسمياتها الحالية.', detached: 'إزالة السطر تفصل المواصفة عن هذا المنتج فقط، وتبقى الأسماء والقيم المشتركة محفوظة.' },
} as const;

function Field({ label, value, maxLength, disabled, onChange }: { label: string; value: string; maxLength: number; disabled?: boolean; onChange: (value: string) => void }) {
  return <label className="block text-xs font-semibold text-slate-600">{label}<input value={value} maxLength={maxLength} disabled={disabled} onChange={(event) => onChange(event.target.value)} className={`${input} mt-1 disabled:bg-slate-100`} /></label>;
}

export default function ProductAttributesEditor({ product, draft, lang, onChange }: {
  product?: AdminProduct; draft: ProductDraft; lang: Language; onChange: (draft: ProductDraft) => void;
}) {
  const t = copy[lang];
  const status = product ? attributeSourceStatus(product) : 'unavailable';
  const setAttributes = (attributes: AttributeDraft[]) => onChange({ ...draft, attributes });
  const setAttribute = (key: string, change: Partial<AttributeDraft>) => setAttributes(draft.attributes.map((item) => item.key === key ? { ...item, ...change } : item));
  const move = (index: number, direction: number) => {
    const target = index + direction;
    if (target < 0 || target >= draft.attributes.length) return;
    const next = [...draft.attributes];
    [next[index], next[target]] = [next[target], next[index]];
    setAttributes(next);
  };
  return <section className="rounded-xl border border-slate-200 p-4">
    <h3 className="font-bold">{t.title}</h3>
    <p className="mt-1 text-xs text-slate-500">{t.description}</p>
    {!product && <p role="note" className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{t.createFirst}</p>}
    {product && status !== 'ready' && <p role="alert" className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{status === 'malformed' ? t.malformed : t.unavailable}</p>}
    {product && status === 'ready' && <div className="mt-4 space-y-3">
      <p className="text-xs text-slate-500">{t.shared}</p>
      {draft.attributes.map((attribute, index) => {
        const original = product.attributes?.find((item) => item.id === attribute.id);
        const canEditEnglishName = !original || normalize(attribute.nameAr) !== normalize(original.name.ar);
        const canEditEnglishValue = !original || normalize(attribute.valueAr) !== normalize(original.value.ar);
        return <div key={attribute.key} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={`${t.nameAr} *`} value={attribute.nameAr} maxLength={80} onChange={(nameAr) => setAttribute(attribute.key, { nameAr, ...(original ? { nameEn: normalize(nameAr) === normalize(original.name.ar) ? original.name.en ?? '' : '' } : {}) })} />
            <Field label={t.nameEn} value={attribute.nameEn} maxLength={80} disabled={!canEditEnglishName} onChange={(nameEn) => setAttribute(attribute.key, { nameEn })} />
            <Field label={`${t.valueAr} *`} value={attribute.valueAr} maxLength={160} onChange={(valueAr) => setAttribute(attribute.key, { valueAr, ...(original ? { valueEn: normalize(valueAr) === normalize(original.value.ar) ? original.value.en ?? '' : '' } : {}) })} />
            <Field label={t.valueEn} value={attribute.valueEn} maxLength={160} disabled={!canEditEnglishValue} onChange={(valueEn) => setAttribute(attribute.key, { valueEn })} />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
            <button type="button" disabled={index === 0} onClick={() => move(index, -1)} className="rounded border px-2 py-1 disabled:opacity-40">↑</button>
            <button type="button" disabled={index === draft.attributes.length - 1} onClick={() => move(index, 1)} className="rounded border px-2 py-1 disabled:opacity-40">↓</button>
            <button type="button" onClick={() => setAttributes(draft.attributes.filter((item) => item.key !== attribute.key))} className="rounded border px-2 py-1">{t.remove}</button>
            {attribute.id && <span dir="ltr" className="break-all text-slate-500">Association: {attribute.id} · Definition: {attribute.definitionId} · Value: {attribute.valueId}</span>}
          </div>
        </div>;
      })}
      <button type="button" disabled={draft.attributes.length >= 40} onClick={() => setAttributes([...draft.attributes, { key: crypto.randomUUID(), nameAr: '', nameEn: '', valueAr: '', valueEn: '' }])} className="rounded-lg border border-[#8e4deb] px-3 py-2 text-sm font-bold text-[#8e4deb] disabled:opacity-40">{t.add}</button>
      <p className="text-xs text-slate-500">{t.detached}</p>
    </div>}
  </section>;
}
