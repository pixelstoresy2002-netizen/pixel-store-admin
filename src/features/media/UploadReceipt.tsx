'use client';

import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import type { UploadedMedia } from '@/lib/admin-media';

const Receipt = createContext<{ item: UploadedMedia | null; setItem: (item: UploadedMedia) => void } | null>(
  null,
);

export function UploadReceipt({ children }: { children: ReactNode }) {
  const [item, setItem] = useState<UploadedMedia | null>(null);
  const value = useMemo(() => ({ item, setItem }), [item]);
  return <Receipt.Provider value={value}>{children}</Receipt.Provider>;
}

export function useUploadReceipt() {
  const receipt = useContext(Receipt);
  if (!receipt) throw new Error('Missing media layout');
  return receipt;
}
