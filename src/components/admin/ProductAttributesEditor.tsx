'use client';

import { attributeSourceStatus, type ProductDraft } from '@/lib/product-editor';
import type { AdminProduct, Language } from '@/types/api';

const copy = {
  en: { title: 'Structured specifications', note: 'Attribute editing is unavailable until the API documents how shared records are resolved and existing extraSpecs are preserved.', unavailable: 'Structured attributes are unavailable or incomplete in the product response.', empty: 'No structured attributes.', association: 'Association', definition: 'Definition', value: 'Value' },
  ar: { title: 'المواصفات المنظمة', note: 'تعديل المواصفات غير متاح حتى توضح واجهة API كيفية التعامل مع السجلات المشتركة والحفاظ على extraSpecs الحالية.', unavailable: 'المواصفات المنظمة غير متاحة أو غير مكتملة في استجابة المنتج.', empty: 'لا توجد مواصفات منظمة.', association: 'الارتباط', definition: 'التعريف', value: 'القيمة' },
} as const;

export default function ProductAttributesEditor({ product, lang }: {
  product?: AdminProduct; draft: ProductDraft; lang: Language; onChange: (draft: ProductDraft) => void;
}) {
  const t = copy[lang];
  const status = product ? attributeSourceStatus(product) : 'unavailable';
  return <section className="rounded-xl border border-slate-200 p-4">
    <h3 className="font-bold">{t.title}</h3>
    <p role="note" className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{t.note}</p>
    {product && status !== 'ready' && <p className="mt-3 text-sm text-slate-500">{t.unavailable}</p>}
    {product && status === 'ready' && (product.attributes!.length ? <ul className="mt-4 space-y-3">
      {product.attributes!.map((attribute) => <li key={attribute.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
        <p><span lang="ar" dir="auto">{attribute.name.ar}: {attribute.value.ar}</span></p>
        {(attribute.name.en || attribute.value.en) && <p lang="en" dir="auto">{attribute.name.en || '—'}: {attribute.value.en || '—'}</p>}
        <p className="mt-2 break-all text-xs text-slate-500">{t.association}: <span dir="ltr">{attribute.id}</span> · {t.definition}: <span dir="ltr">{attribute.definitionId}</span> · {t.value}: <span dir="ltr">{attribute.valueId}</span></p>
      </li>)}
    </ul> : <p className="mt-3 text-sm text-slate-500">{t.empty}</p>)}
  </section>;
}
