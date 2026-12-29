'use client';

import { createContext, useContext } from 'react';
import type { Language } from '@/types/api';

export const DashboardContext = createContext<{
  lang: Language;
  ownerId: string;
  setDirty: (value: boolean) => void;
  setBusy: (value: boolean) => void;
} | null>(null);

export function useDashboard() {
  const value = useContext(DashboardContext);
  if (!value) throw new Error('Dashboard provider required');
  return value;
}
