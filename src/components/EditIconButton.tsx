import Link from 'next/link';
import { Pencil } from 'lucide-react';

export function EditIconButton({ href, label }: { href: string; label: string }) {
  return <Link prefetch={false} href={href} title={label} aria-label={label} className="edit-icon">
    <Pencil aria-hidden="true" size={17} />
  </Link>;
}
