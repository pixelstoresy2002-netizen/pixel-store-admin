'use client';

import { useState } from 'react';
import { RecordLoader } from '@/components/RecordLoader';
import PaginationControls from '@/components/PaginationControls';
import { loadUseCategories, removalIssue, categoryFeedback } from '@/lib/product-use-categories';
import { isSelectableRoot } from '@/lib/category-tree';
import { searchHints } from '@/lib/search-hints';
import type { Language } from '@/types/api';

const pageSize = 9;

type Props = { disabled: boolean; lang: Language; selected: string[]; original: readonly string[]; onChange: (ids: string[]) => void };

export default function ProductUseCategories({ disabled, lang, selected, original, onChange }: Props) {
  const ar = lang === 'ar';
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [issue, setIssue] = useState<keyof typeof categoryFeedback>();
  return <fieldset disabled={disabled} className="use-form-section use-section-divider">
    <legend>{ar ? 'الفئات المناسبة' : 'Applicable categories'}</legend>
    <p className="use-form-help">{ar ? 'حددي الفئات الرئيسية المناسبة لهذا الاستخدام.' : 'Select the main categories where this use is applicable.'}</p>
    <RecordLoader load={loadUseCategories}>{rows => {
      const roots = [...rows.values()].filter(isSelectableRoot);
      const term = query.trim().toLocaleLowerCase(lang);
      const matches = roots.filter(row => [row.nameAr, row.nameEn, row.slug].some(value =>
        typeof value === 'string' && value.toLocaleLowerCase(lang).includes(term)));
      function toggle(id: string) {
        const removing = selected.includes(id);
        const next = removing ? selected.filter(value => value !== id) : [...selected, id];
        if (next.length > 100) { setIssue('limit'); return; }
        if (next.some(value => rows.get(value)?.isActive !== true)) { setIssue('unavailable'); return; }
        const reason = removing ? removalIssue(id, next, rows) : undefined;
        if (reason && original.includes(id)) { setIssue(reason); return; }
        // Undoing an unsaved addition is safe, even when a subcategory still uses this tag.
        setIssue(reason === 'assigned' ? 'stillAssigned' : reason);
        onChange(next);
      }
      return <>
        {roots.length > pageSize && <label className="use-category-search">
          <span className="sr-only">{ar ? 'بحث في الفئات الرئيسية' : 'Search main categories'}</span>
          <input type="search" dir={ar ? 'rtl' : 'ltr'} placeholder={searchHints.categories[lang]} maxLength={120} value={query}
            onChange={event => { setQuery(event.target.value); setPage(1); }}
            onKeyDown={event => { if (event.key === 'Enter') event.preventDefault(); }} />
        </label>}
        {matches.length ? <div className="use-root-grid">{matches.slice((page-1)*pageSize, page*pageSize).map(row =>
          <label key={row.id} className="use-root-option">
            <input type="checkbox" checked={selected.includes(row.id)} onChange={() => toggle(row.id)} />
            <bdi>{String(row[ar ? 'nameAr' : 'nameEn'] || row.nameAr || row.nameEn)}</bdi>
          </label>)}</div> : <p role="status">{term ? (ar ? 'لا توجد فئات مطابقة.' : 'No matching categories.') :
            (ar ? 'لا توجد فئات رئيسية فعّالة.' : 'No active main categories.')}</p>}
        <PaginationControls lang={lang} page={page} totalPages={Math.ceil(matches.length / pageSize)} onPage={setPage} />
        {issue && <p role="alert" className="use-category-feedback">{categoryFeedback[issue][lang]}</p>}
      </>;
    }}</RecordLoader>
  </fieldset>;
}
