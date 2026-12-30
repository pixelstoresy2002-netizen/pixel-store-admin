import { Children, cloneElement, isValidElement, useId, type ReactElement, type ReactNode } from 'react';
import type { Language, ProductReferences, StockStatus } from '@/types/api';
export const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#e86930] focus:ring-2 focus:ring-[#e86930]/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8e4deb]';
export const stockStatuses: StockStatus[] = ['IN_STOCK', 'ON_REQUEST', 'OUT_OF_STOCK'];

export function Field({
  label,
  children,
  className = '',
  controlId,
}: {
  label: string;
  children: ReactNode;
  className?: string;
  controlId?: string;
}) {
  const generatedId = useId();
  const id = controlId ?? generatedId;
  const elements = Children.toArray(children);
  const control = elements[0];
  const descriptions = elements
    .slice(1)
    .map((element, index) =>
      isValidElement(element) && element.type === 'span' ? `${id}-description-${index}` : null,
    );
  const describedBy = descriptions.filter(Boolean).join(' ') || undefined;
  return (
    <div className={`block text-sm font-semibold text-slate-700 ${className}`}>
      <label htmlFor={id}>{label}</label>
      <div className="mt-1">
        {isValidElement(control)
          ? cloneElement(control as ReactElement<{ id?: string; 'aria-describedby'?: string }>, {
              id,
              'aria-describedby': describedBy,
            })
          : control}
        {elements
          .slice(1)
          .map((element, index) =>
            descriptions[index] && isValidElement(element)
              ? cloneElement(element as ReactElement<{ id?: string }>, { id: descriptions[index]! })
              : element,
          )}
      </div>
    </div>
  );
}

export function categoryLabel(
  category: ProductReferences['categories'][number],
  all: ProductReferences['categories'],
  lang: Language,
) {
  const parent = category.parentId ? all.find((item) => item.id === category.parentId) : undefined;
  const name = lang === 'ar' ? category.nameAr : category.nameEn;
  return parent ? `${lang === 'ar' ? parent.nameAr : parent.nameEn} / ${name}` : name;
}
