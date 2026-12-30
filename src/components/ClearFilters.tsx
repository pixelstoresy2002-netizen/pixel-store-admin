import type { Language } from '@/types/api';

export function ClearFilters({ active, lang, onClear }: { active: boolean; lang: Language; onClear: () => void }) {
  if (!active) return null;
  return <button type="button" className="admin-action admin-action-secondary" onClick={onClear}>
    {lang === 'ar' ? 'مسح الفلاتر' : 'Clear filters'}
  </button>;
}
