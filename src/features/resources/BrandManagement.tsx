'use client';

import { useId, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { EditIconButton } from '@/components/EditIconButton';
import { CenteredDialog } from '@/components/CenteredDialog';
import { StatusSwitch, TaxonomyFeedback, useTaxonomySave } from './TaxonomyStatus';
import { resourceDraft, ResourceMutationUncertain, ResourceValidationError, saveResource, type ResourceRecord } from '@/lib/admin-resources';
import type { Language } from '@/types/api';
import { resourceCopy } from './presentation';

type BrandProps = { lang: Language; refresh: () => Promise<void> };

function BrandNameForm({ item, lang, refresh, close, trigger }: BrandProps & {
  item?: ResourceRecord; close: (saved: boolean) => void; trigger?: React.RefObject<HTMLButtonElement | null>;
}) {
  // A draft keeps its original concurrency token even if another row refreshes the list.
  const [original] = useState(item);
  const [draft, setDraft] = useState(() => resourceDraft('brands', original));
  const { busy, error, run } = useTaxonomySave();
  const input = useRef<HTMLInputElement>(null);
  const errorId = useId();
  const ar = lang === 'ar';
  const t = resourceCopy(lang);
  const fieldLabel = ar ? 'اسم العلامة التجارية' : 'Brand name';
  const nameInvalid = error instanceof ResourceValidationError && error.message === 'name';
  useLayoutEffect(() => {
    if (original) { input.current?.focus(); input.current?.select(); }
  }, [original]);
  function cancel(reload = false) {
    if (busy) return;
    close(false);
    if (reload || error instanceof ResourceMutationUncertain) void refresh();
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    void run(async () => {
      const name = String(draft.name).trim();
      if (original && name === original.name) { close(false); return; }
      await saveResource('brands', { ...draft, name }, original);
      await refresh();
      close(true);
    });
  }
  const form = <form className={original ? 'brand-inline-form' : 'brand-create-form'} noValidate onSubmit={submit}
    onKeyDown={event => { if (original && event.key === 'Escape') { event.preventDefault(); cancel(); } }}>
    <label className="editor-field"><span className={original ? 'sr-only' : undefined}>{fieldLabel}</span>
      <input ref={input} type="text" dir="auto" required value={String(draft.name)} disabled={busy}
        aria-invalid={nameInvalid || undefined} aria-describedby={error ? errorId : undefined}
        onChange={event => setDraft({ ...draft, name: event.target.value })} />
    </label>
    {!original && <label className="brand-active-field"><input type="checkbox" checked={draft.isActive === true} disabled={busy}
      onChange={event => setDraft({ ...draft, isActive: event.target.checked })} /> {t.active}</label>}
    <div className="brand-actions">
      <button type="submit" className="admin-action admin-action-primary" disabled={busy || error instanceof ResourceMutationUncertain}>{busy ? t.saving : t.save}</button>
      <button type="button" className="admin-action admin-action-secondary" disabled={busy} onClick={() => cancel()}>{t.cancel}</button>
    </div>
    <TaxonomyFeedback lang={lang} error={error} id={errorId} reload={() => cancel(true)} />
  </form>;
  return trigger ? <CenteredDialog compact busy={busy} lang={lang} title={ar ? 'إضافة علامة تجارية' : 'Add brand'}
    initialFocus={input} returnFocus={trigger} onClose={() => cancel()}>{form}</CenteredDialog> : form;
}

export function BrandCreate({ lang, refresh, onCreated }: BrandProps & { onCreated: () => void }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  return <>
    <button type="button" ref={trigger} aria-haspopup="dialog" className="admin-action admin-action-primary" onClick={() => setOpen(true)}>
      {lang === 'ar' ? 'إضافة علامة تجارية' : 'Add brand'}
    </button>
    {open && <BrandNameForm trigger={trigger} lang={lang} refresh={refresh} close={saved => { setOpen(false); if (saved) onCreated(); }} />}
  </>;
}

export function BrandRow({ item, lang, refresh }: BrandProps & { item: ResourceRecord }) {
  const [editing, setEditing] = useState(false);
  const editButton = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  const { busy, error, run, clearError } = useTaxonomySave();
  const errorId = useId();
  const ar = lang === 'ar';
  const t = resourceCopy(lang);
  const name = String(item.name);
  const active = item.isActive === true;
  const referenced = active && (item._count as { products: number }).products > 0;
  const editLabel = (ar ? 'تعديل اسم' : 'Rename') + ' ' + name;
  const switchLabel = (active ? (ar ? 'تعطيل' : 'Deactivate') : (ar ? 'تفعيل' : 'Activate')) + ' ' + name;
  useLayoutEffect(() => {
    if (!editing && restoreFocus.current) { editButton.current?.focus(); restoreFocus.current = false; }
  }, [editing]);
  return <li className="brand-row">
    {editing ? <BrandNameForm item={item} lang={lang} refresh={refresh} close={() => { restoreFocus.current = true; setEditing(false); }} /> : <>
      <div className="brand-identity"><strong dir="auto">{name}</strong></div>
      <div className="brand-actions">
        <StatusSwitch active={active} label={switchLabel} disabled={busy || error instanceof ResourceMutationUncertain}
          reason={referenced ? (ar ? 'العلامة مرتبطة بمنتجات. يلزم فك ارتباطها قبل التعطيل.' : 'Unlink the products before deactivating this brand.') : undefined}
          onChange={() => void run(async () => {
            await saveResource('brands', { ...resourceDraft('brands', item), isActive: !active }, item);
            await refresh();
          })} />
        <EditIconButton buttonRef={editButton} label={editLabel} disabled={busy || error instanceof ResourceMutationUncertain}
          onClick={() => { clearError(); setEditing(true); }} />
      </div>
      {busy && <span role="status">{t.saving}</span>}
      <TaxonomyFeedback lang={lang} id={errorId} error={error} reload={async () => { await refresh(); clearError(); }} />
    </>}
  </li>;
}
