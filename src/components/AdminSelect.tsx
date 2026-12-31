'use client';

import { Children, Fragment, isValidElement, useState, useSyncExternalStore, type ReactNode, type KeyboardEvent, type SelectHTMLAttributes } from 'react';
import { Combobox, ComboboxButton, ComboboxInput, ComboboxOption, ComboboxOptions, Listbox, ListboxButton, ListboxOption, ListboxOptions } from '@headlessui/react';
import { searchHints } from '@/lib/search-hints';
import { Check, ChevronDown } from 'lucide-react';
import type { Language } from '@/types/api';

type Props = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'onChange' | 'value' | 'lang'> & {
  searchable?: boolean;
  placeholder?: string;
  lang: Language;
  value: string;
  onChange: (event: { target: { value: string } }) => void;
};
type Option = { value: string; text: string; disabled?: boolean };

export function selectOptions(children: ReactNode): Option[] {
  return Children.toArray(children).flatMap(child => {
    if (!isValidElement<{ value: string; disabled?: boolean; children: ReactNode }>(child)) return [];
    if (child.type === Fragment) return selectOptions(child.props.children);
    if (child.type !== 'option') return [];
    return [{ value: child.props.value, disabled: child.props.disabled, text: Children.toArray(child.props.children).join('') }];
  });
}

export function openSelectOnEnter(event: KeyboardEvent<HTMLButtonElement>) {
  if (event.key !== 'Enter') return;
  event.preventDefault();
  event.currentTarget.click();
}

export function matchingSelectOptions(options: Option[], query: string) {
  const term = query.trim().toLocaleLowerCase();
  return options.filter(option => option.text.toLocaleLowerCase().includes(term));
}

const subscribe = () => () => {};
const available = () => typeof document !== 'undefined' && typeof document.createElement === 'function';
const server = () => false;
const anchor = { to: 'bottom' as const, gap: 4, padding: 8 };

export default function AdminSelect({ lang, children, value, onChange, placeholder, searchable, ...props }: Props) {
  const enhanced = useSyncExternalStore(subscribe, available, server);
  const [query, setQuery] = useState('');
  const options = selectOptions(children);
  const label = options.find(option => option.value === value)?.text ?? '';
  const ar = lang === 'ar';
  const choose = (next: string | null) => {
    if (next !== null && next !== value && !props.disabled) onChange({ target: { value: next } });
  };
  const dir = ar ? 'rtl' : 'ltr';
  if (!enhanced) return <button type="button" id={props.id} dir={dir} aria-label={props['aria-label']} disabled aria-busy="true" className="admin-select-trigger">
    <bdi>{label}</bdi><ChevronDown aria-hidden="true" size={16} />
  </button>;
  const control = { id: props.id, dir, 'aria-invalid': props['aria-invalid'], 'aria-labelledby': props['aria-labelledby'], 'aria-label': props['aria-label'], 'aria-describedby': props['aria-describedby'] };
  const panel = { anchor, portal: true, modal: false, dir: ar ? 'rtl' : 'ltr', className: 'admin-select-panel' };
  const content = (option: Option) => <><bdi>{option.text}</bdi>{value === option.value && <Check size={16} aria-hidden="true" />}</>;
  if (!searchable && options.length <= 8) return <Listbox value={value} onChange={choose} disabled={props.disabled}>
    <ListboxButton {...control} className="admin-select-trigger" onKeyDown={openSelectOnEnter}><bdi>{label}</bdi><ChevronDown aria-hidden="true" size={16} /></ListboxButton>
    <ListboxOptions {...panel}>{options.map(option => <ListboxOption className="admin-select-option" key={option.value} value={option.value} disabled={option.disabled}>{content(option)}</ListboxOption>)}</ListboxOptions>
  </Listbox>;
  const matches = matchingSelectOptions(options, query);
  return <Combobox value={value} onChange={choose} disabled={props.disabled} onClose={() => setQuery('')} immediate>
    <span className="admin-combobox" dir={dir}>
      <ComboboxInput {...control} placeholder={placeholder ?? searchHints.options[lang]} aria-required={props.required || undefined} className="admin-select-trigger"
        displayValue={() => label} onChange={event => setQuery(event.target.value)} autoComplete="off" />
      <ComboboxButton aria-label={ar ? 'عرض الخيارات' : 'Show options'}><ChevronDown aria-hidden="true" size={16} /></ComboboxButton>
    </span>
    <ComboboxOptions {...panel}>
      {matches.map(option => <ComboboxOption className="admin-select-option" key={option.value} value={option.value} disabled={option.disabled}>{content(option)}</ComboboxOption>)}
      {!matches.length && <div role="status" className="p-3 text-sm">{ar ? 'لا توجد نتائج' : 'No matching options'}</div>}
    </ComboboxOptions>
  </Combobox>;
}
