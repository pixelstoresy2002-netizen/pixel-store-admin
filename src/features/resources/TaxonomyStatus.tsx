'use client';

import { useId, useRef, useState } from 'react';
import { CenteredDialog } from '@/components/CenteredDialog';
import { ApiError } from '@/lib/api';
import { resourceDraft, ResourceMutationUncertain, ResourceValidationError, saveResource, type ResourceRecord } from '@/lib/admin-resources';
import type { Language } from '@/types/api';
import { apiFeedback, reloadCodes, resourceCopy } from './presentation';

export function useTaxonomySave() {
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  async function run(operation: () => Promise<void>) {
    if (lock.current || error instanceof ResourceMutationUncertain) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try { await operation(); }
    catch (failure) { setError(failure); }
    finally { lock.current = false; setBusy(false); }
  }
  return { busy, error, run, clearError: () => setError(null) };
}

export function TaxonomyFeedback({ error, lang, reload, id }: { error: unknown; lang: Language; reload: () => void; id: string }) {
  if (!error) return null;
  const ar = lang === 'ar';
  const fallback = resourceCopy(lang).error;
  let message = fallback;
  if (error instanceof ApiError) message = apiFeedback(error, lang, fallback);
  if (error instanceof ResourceValidationError) {
    message = error.message === 'name'
      ? (ar ? 'أدخل اسم العلامة التجارية من حرف واحد إلى ٢٠٠ حرف.' : 'Enter a brand name of 1 to 200 characters.')
      : (ar ? 'تعذّر التحقق من توافق إصدار الخادم. أعد المحاولة.' : 'Could not verify the backend release. Try again.');
  }
  const uncertain = error instanceof ResourceMutationUncertain;
  if (uncertain) message = ar ? 'تعذّر تأكيد الحفظ. راجع القائمة قبل المحاولة مجدداً.' : 'Save could not be confirmed. Check the list before retrying.';
  const showReload = uncertain || (error instanceof ApiError && (error.status === 409 || error.status === 404 || reloadCodes.has(error.code ?? '') || error.code === 'TAXONOMY_REFERENCED'));
  return <div role="alert" id={id} className="brand-feedback">{message}{' '}
    {showReload && <button type="button" className="admin-text-link" onClick={reload}>{ar ? 'تجاهل التعديل وتحديث القائمة' : 'Discard changes and reload list'}</button>}
  </div>;
}

export function StatusSwitch({ active, label, disabled, reason, buttonRef, confirms, onChange }: {
  active: boolean; label: string; disabled?: boolean; reason?: string; confirms?: boolean;
  buttonRef?: React.RefObject<HTMLButtonElement | null>; onChange: () => void;
}) {
  const hint = useId();
  const [showHint, setShowHint] = useState(false);
  return <span className="taxonomy-status-control">
    <button ref={buttonRef} type="button" role="switch" className="taxonomy-switch" aria-checked={active}
      aria-label={label} title={reason ? undefined : label} aria-haspopup={confirms && !reason ? 'dialog' : undefined}
      aria-describedby={reason ? hint : undefined} aria-disabled={reason ? true : undefined} disabled={disabled}
      onFocus={() => setShowHint(true)} onBlur={() => setShowHint(false)}
      onMouseEnter={() => setShowHint(true)} onMouseLeave={() => setShowHint(false)}
      onKeyDown={event => { if (event.key === 'Escape') setShowHint(false); }}
      onClick={() => { if (reason) setShowHint(true); else if (!disabled) onChange(); }}><span aria-hidden="true" /></button>
    {reason && <span id={hint} role="tooltip" className={showHint ? 'taxonomy-status-hint' : 'sr-only'}>{reason}</span>}
  </span>;
}

function categoryRestriction(item: ResourceRecord, known: ReadonlyMap<string, ResourceRecord | null>, lang: Language) {
  const ar = lang === 'ar';
  if (item.isActive) {
    const counts = item._count as { products: number; children: number };
    if (counts.children) return ar ? 'توجد فئات فرعية مرتبطة. انقلها قبل تعطيل الفئة.' : 'Move the child categories before deactivating this category.';
    if (counts.products) return ar ? 'توجد منتجات مرتبطة. انقلها قبل تعطيل الفئة.' : 'Reassign the linked products before deactivating this category.';
    return;
  }
  const visited = new Set([item.id]);
  let parent = item.parentId;
  while (typeof parent === 'string') {
    if (visited.has(parent)) return ar ? 'تحقق من التسلسل الهرمي قبل التفعيل.' : 'Review the category hierarchy before activating.';
    visited.add(parent);
    const row = known.get(parent);
    if (!row) break; // The protected write validates ancestors outside this projection.
    if (!row.isActive) return ar ? 'فعّل الفئات الأب أولاً.' : 'Activate the parent categories first.';
    parent = row.parentId;
  }
}

export function CategoryStatus({ item, known, name, lang, refresh }: {
  item: ResourceRecord; known: ReadonlyMap<string, ResourceRecord | null>; name: string; lang: Language; refresh: () => Promise<void>;
}) {
  const ar = lang === 'ar';
  const t = resourceCopy(lang);
  const trigger = useRef<HTMLButtonElement>(null);
  const [original, setOriginal] = useState<ResourceRecord>();
  const { busy, error, run, clearError } = useTaxonomySave();
  const errorId = useId();
  const active = item.isActive === true;
  const action = (enabled: boolean) => enabled ? (ar ? 'تفعيل' : 'Activate') : (ar ? 'تعطيل' : 'Deactivate');
  const review = error instanceof ResourceMutationUncertain || (error instanceof ApiError && (error.status === 409 || error.status === 404));
  return <div className="category-status-actions">
    <StatusSwitch active={active} label={action(!active) + ' ' + name} buttonRef={trigger} confirms
      disabled={busy || review} reason={categoryRestriction(item, known, lang)}
      onChange={() => { clearError(); setOriginal(item); }} />
    {original && <CenteredDialog compact lang={lang} returnFocus={trigger} busy={busy} onClose={() => { if (!busy) setOriginal(undefined); }}
      title={action(!original.isActive) + ' ' + name}
      subtitle={original.isActive ? (ar ? 'ستختفي هذه الفئة من الكتالوج العام.' : 'This category will be hidden from the public catalog.') :
        (ar ? 'ستظهر هذه الفئة في الكتالوج العام. تصبح منتجاتها مؤهّلة للعرض إذا استوفت شروط النشر الأخرى.' :
          'This category will appear in the public catalog. Its products can appear if they meet the other publication requirements.')}>
      <div className="taxonomy-confirm-actions">
        <button type="button" className="admin-action admin-action-primary" disabled={busy} onClick={async () => {
          await run(async () => {
            try {
              await saveResource('categories', { ...resourceDraft('categories', original), isActive: !original.isActive }, original);
              await refresh();
            } finally { setOriginal(undefined); }
          });
        }}>{busy ? t.saving : action(!original.isActive)}</button>
        <button type="button" className="admin-action admin-action-secondary" disabled={busy} onClick={() => setOriginal(undefined)}>{t.cancel}</button>
      </div>
    </CenteredDialog>}
    <TaxonomyFeedback lang={lang} id={errorId} error={error} reload={async () => { await refresh(); clearError(); }} />
  </div>;
}
