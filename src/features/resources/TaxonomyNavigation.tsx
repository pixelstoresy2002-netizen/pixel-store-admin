'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { sectionActive } from '@/lib/admin-routing';
import type { Language } from '@/types/api';
import { organizationTitle, resourceBase, taxonomyKinds, titles } from './presentation';

export function TaxonomyNavigation({ lang }: { lang: Language }) {
  const path = usePathname();
  return <nav className="taxonomy-segments" aria-label={organizationTitle[lang]}>
    {taxonomyKinds.map(kind => {
      const href = resourceBase(kind);
      return <Link key={kind} prefetch={false} href={href}
        aria-current={path === href ? 'page' : sectionActive(path, href) ? 'location' : undefined}>
        {titles[kind][lang]}
      </Link>;
    })}
  </nav>;
}
