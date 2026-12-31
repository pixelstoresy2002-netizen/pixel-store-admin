'use client';

import { useId } from 'react';
import AdminSelect from '@/components/AdminSelect';
import { RecordLoader } from '@/components/RecordLoader';
import { loadUseCategories } from '@/lib/product-use-categories';
import { searchHints } from '@/lib/search-hints';
import type { ResourceRecord } from '@/lib/admin-resources';
import type { Language } from '@/types/api';

function eligibleParent(row: ResourceRecord, editingId: string | undefined, rows: Map<string, ResourceRecord>) {
  if (!row.isActive) return false;
  const visited = new Set(editingId ? [editingId] : []);
  let ancestor: ResourceRecord | undefined = row;
  while (ancestor && !visited.has(ancestor.id)) {
    if (ancestor.parentId === null) return true;
    visited.add(ancestor.id);
    ancestor = rows.get(String(ancestor.parentId));
  }
  return false;
}

export default function CategoryRelationshipPicker({ lang, value, categoryId, disabled, onChange }: {
  lang: Language; value: string; categoryId?: string; disabled: boolean; onChange: (value: string) => void;
}) {
  const ar = lang === 'ar';
  const label = ar ? 'ضمن أي فئة؟ (اختياري)' : 'Parent category (optional)';
  const inputId = useId();
  return <div className="editor-field">
    <label htmlFor={inputId}>{label}</label>
    <RecordLoader load={loadUseCategories}>{rows => {
      const choices = [...rows.values()].filter(row => eligibleParent(row, categoryId, rows));
      const name = (row: ResourceRecord) => String(row[ar ? 'nameAr' : 'nameEn'] || row.nameAr || row.nameEn);
      const saved = rows.get(value);
      return <AdminSelect id={inputId} aria-label={label} searchable lang={lang} disabled={disabled} value={value}
        placeholder={searchHints.categories[lang]} onChange={event => onChange(event.target.value)}>
        <option value="">{ar ? 'فئة رئيسية' : 'Main category'}</option>
        {value && !choices.some(row => row.id === value) && <option value={value} disabled>
          {(saved ? name(saved) + ' · ' : '') + (ar ? 'فئة غير متاحة' : 'Category unavailable')}
        </option>}
        {choices.map(row => <option key={row.id} value={row.id}>{name(row)}</option>)}
      </AdminSelect>;
    }}</RecordLoader>
  </div>;
}
