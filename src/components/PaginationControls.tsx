import { ChevronLeft, ChevronRight } from 'lucide-react';
import { paginationState } from '@/lib/pagination';
import type { Language } from '@/types/api';

export default function PaginationControls({ page, totalPages, lang, onPage, totalKnown = true }: {
  page: number; totalPages: number; lang: Language; onPage: (page: number) => void; totalKnown?: boolean;
}) {
  const pages = paginationState(page, Math.min(10000, totalPages));
  if (!pages.show) return null;
  const ar = lang === 'ar';
  const Previous = ar ? ChevronRight : ChevronLeft;
  const Next = ar ? ChevronLeft : ChevronRight;
  return <nav className="admin-pagination" dir={ar ? 'rtl' : 'ltr'} aria-label={ar ? 'تصفح الصفحات' : 'Pagination'}>
    <button type="button" aria-label={ar ? 'الصفحة السابقة' : 'Previous page'} disabled={!pages.canPrevious} onClick={() => onPage(page - 1)}><Previous aria-hidden="true" size={18} /></button>
    <span aria-current="page">{totalKnown ? <>{page.toLocaleString(lang)} {ar ? 'من' : 'of'} {pages.lastPage.toLocaleString(lang)}</> : <>{ar ? 'الصفحة' : 'Page'} {page.toLocaleString(lang)}</>}</span>
    <button type="button" aria-label={ar ? 'الصفحة التالية' : 'Next page'} disabled={!pages.canNext} onClick={() => onPage(page + 1)}><Next aria-hidden="true" size={18} /></button>
  </nav>;
}
