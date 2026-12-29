'use client';
import Link from 'next/link';
import { useDashboard } from '@/providers/dashboard';

export function EditorBack({ href }: { href: string }) {
  const { lang } = useDashboard();
  return (
    <Link prefetch={false} href={href} className="mb-4 inline-block text-sm font-bold underline">
      {lang === 'ar' ? 'العودة إلى القائمة' : 'Back to list'}
    </Link>
  );
}
