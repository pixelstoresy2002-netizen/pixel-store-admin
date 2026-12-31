'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useDashboard } from '@/providers/dashboard';
import { ApiError } from '@/lib/api';

export function RecordLoader<T>({
  load,
  children,
}: {
  load: (signal: AbortSignal) => Promise<T | null>;
  children: (item: T) => ReactNode;
}) {
  const { lang } = useDashboard();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{ item: T | null } | { error: unknown }>();
  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal)
      .then((item) => {
        if (!controller.signal.aborted) setState({ item });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setState({ error });
      });
    return () => controller.abort();
  }, [load, attempt]);
  if (!state) return <p role="status">{lang === 'ar' ? 'جارٍ التحميل…' : 'Loading…'}</p>;
  if ('error' in state) {
    const error = state.error;
    return (
      <p role="alert">
        {error instanceof ApiError && error.status === 403
          ? lang === 'ar'
            ? 'صلاحية العرض مرفوضة.'
            : 'Access denied.'
          : lang === 'ar'
            ? 'تعذّر تحميل السجل.'
            : 'Could not load record.'}{' '}
        {error instanceof ApiError && <bdi>{error.requestId}</bdi>}{' '}
        <button type="button"
          className="underline"
          onClick={() => {
            setState(undefined);
            setAttempt((value) => value + 1);
          }}
        >
          {lang === 'ar' ? 'إعادة المحاولة' : 'Retry'}
        </button>
      </p>
    );
  }
  if (state.item === null)
    return <p role="alert">{lang === 'ar' ? 'السجل غير موجود.' : 'Record not found.'}</p>;
  return children(state.item);
}
