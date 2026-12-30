'use client';
import Link from 'next/link';
import { useDashboard } from '@/providers/dashboard';

export function EditorBack({ href }: { href: string }) {
  const { lang } = useDashboard();
  const returnsToTag = href.split('?')[0].endsWith('/edit') && href.startsWith('/taxonomy/use-case-tags/');
  return (
    <Link prefetch={false} href={href} className="mb-4 inline-block text-sm font-bold underline">
      {returnsToTag ? (lang === 'ar' ? 'العودة إلى استخدام المنتج' : 'Back to product use') : (lang === 'ar' ? 'العودة إلى القائمة' : 'Back to list')}
    </Link>
  );
}
