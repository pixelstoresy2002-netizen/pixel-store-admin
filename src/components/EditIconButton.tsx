import Link from 'next/link';
import { Pencil } from 'lucide-react';

type EditProps = { label: string; disabled?: boolean; buttonRef?: React.RefObject<HTMLButtonElement | null> } &
  ({ href: string; onClick?: never } | { href?: never; onClick: () => void });

export function EditIconButton({ href, label, onClick, disabled, buttonRef }: EditProps) {
  const accessible = { title: label, 'aria-label': label, className: 'edit-icon' };
  const icon = <Pencil aria-hidden="true" size={17} />;
  return href !== undefined ? <Link prefetch={false} href={href} {...accessible}>{icon}</Link> :
    <button type="button" ref={buttonRef} disabled={disabled} onClick={onClick} {...accessible}>{icon}</button>;
}
