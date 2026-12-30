'use client';
import Link from 'next/link';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useDashboard } from '@/providers/dashboard';

export const pageTitleId = 'management-page-title';

export function PageHeader({ href, title, id = pageTitleId }: { href?: string; title: string; id?: string }) {
  const { lang } = useDashboard();
  const ar = lang === 'ar';
  const Arrow = ar ? ArrowRight : ArrowLeft;
  const tag = href?.startsWith('/taxonomy/use-case-tags/') && href.split('?')[0].endsWith('/edit');
  const label = tag ? (ar ? 'العودة إلى استخدام المنتج' : 'Back to product use') : (ar ? 'العودة إلى القائمة' : 'Back to list');
  return <header className="management-page-header">
    {href && <Link prefetch={false} href={href} className="admin-action admin-action-secondary editor-back" aria-label={label} title={label}>
      <Arrow size={18} aria-hidden="true" />
    </Link>}
    <h1 id={id} className="text-2xl font-black">{title}</h1>
  </header>;
}
