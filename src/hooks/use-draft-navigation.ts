'use client';

import { useEffect, useRef } from 'react';

export function useDraftNavigation(dirty: boolean, busy: boolean, ar: boolean) {
  const allowHistory = useRef<() => boolean>(() => true);
  // Track the browser's stack position in engines without Navigation API.
  // Next still owns transitions; only canceled traversals are reversed.
  useEffect(() => {
    if ('navigation' in window || typeof window.history?.pushState !== 'function') return;
    const history = window.history;
    const push = history.pushState,
      replace = history.replaceState;
    let position = history.state?.pixelPosition ?? 0;
    let restoring = false;
    replace.call(history, { ...history.state, pixelPosition: position }, '');
    history.pushState = (data, title, url) => {
      push.call(history, { ...data, pixelPosition: position + 1 }, title, url);
      position++;
    };
    history.replaceState = (data, title, url) =>
      replace.call(history, { ...data, pixelPosition: position }, title, url);
    const pop = (event: PopStateEvent) => {
      const target = event.state?.pixelPosition ?? position - 1;
      if (restoring) {
        restoring = false;
        event.stopImmediatePropagation();
        return;
      }
      if (target !== position && !allowHistory.current()) {
        event.stopImmediatePropagation();
        restoring = true;
        history.go(position - target);
      } else position = target;
    };
    window.addEventListener('popstate', pop, true);
    return () => {
      history.pushState = push;
      history.replaceState = replace;
      window.removeEventListener('popstate', pop, true);
    };
  }, []);
  useEffect(() => {
    if (!dirty && !busy) return;
    const confirmLeave = () =>
      !busy &&
      window.confirm(ar ? 'تجاهل التغييرات ومغادرة الصفحة؟' : 'Discard changes and leave this page?');
    const unload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    const click = (e: MouseEvent) => {
      const link = e.target instanceof Element && e.target.closest('a[href]');
      if (
        link &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.shiftKey &&
        link.getAttribute('target') !== '_blank' &&
        !confirmLeave()
      ) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    const traverse = (event: Event & { navigationType?: string }) => {
      if (event.navigationType === 'traverse' && event.cancelable && !confirmLeave()) event.preventDefault();
    };
    const navigation = (window as Window & { navigation?: EventTarget }).navigation;
    allowHistory.current = confirmLeave;
    window.addEventListener('beforeunload', unload);
    document.addEventListener('click', click, true);
    navigation?.addEventListener('navigate', traverse);
    return () => {
      allowHistory.current = () => true;
      window.removeEventListener('beforeunload', unload);
      document.removeEventListener('click', click, true);
      navigation?.removeEventListener('navigate', traverse);
    };
  }, [dirty, busy, ar]);
}
