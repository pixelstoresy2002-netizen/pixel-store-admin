'use client';

import { useEffect, useId, useRef, type ReactNode, type RefObject } from 'react';
import { X } from 'lucide-react';
import type { Language } from '@/types/api';

export function CenteredDialog({ title, subtitle, lang, returnFocus, initialFocus, compact, busy, onClose, children }: {
  title: string; subtitle?: string; lang: Language; returnFocus: RefObject<HTMLButtonElement | null>; initialFocus?: RefObject<HTMLInputElement | null>;
  compact?: boolean; busy?: boolean; onClose: () => void; children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const heading = useId();
  useEffect(() => {
    const panel = dialog.current;
    if (!panel) return;
    panel.showModal();
    (initialFocus?.current ?? close.current)?.focus();
    const trigger = returnFocus.current;
    return () => { panel.close(); if (trigger?.isConnected) trigger.focus({ preventScroll: true }); };
  }, [returnFocus, initialFocus]);
  return <dialog ref={dialog} className={compact ? 'linked-products-dialog compact-dialog' : 'linked-products-dialog'} dir={lang === 'ar' ? 'rtl' : 'ltr'} aria-labelledby={heading}
    onCancel={event => { event.preventDefault(); onClose(); }}
    onClick={event => {
      if (event.target !== event.currentTarget) return;
      const rect = event.currentTarget.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose();
    }}
    onKeyDown={event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;
      const controls = event.currentTarget.querySelectorAll<HTMLElement>('button:enabled, input:enabled, a[href]');
      const first = controls[0], last = controls[controls.length-1];
      if (event.shiftKey && event.target === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && event.target === last) { event.preventDefault(); first.focus(); }
    }}>
    <header className="linked-dialog-heading">
      <div><h2 id={heading}><bdi>{title}</bdi></h2>{subtitle && <p><bdi>{subtitle}</bdi></p>}</div>
      <button ref={close} disabled={busy} type="button" className="admin-action admin-action-secondary" aria-label={lang === 'ar' ? 'إغلاق' : 'Close'} onClick={onClose}><X size={20} aria-hidden /></button>
    </header>
    {children}
  </dialog>;
}
