import type { Language } from '../types/api.ts';

// ManagedMedia exposes no original filename. Identify its preview by format and list position.
export function mediaLabel(mimeType: string, position: number, lang: Language) {
  const format = mimeType.split('/')[1]?.toUpperCase() ?? '';
  const number = new Intl.NumberFormat(lang).format(position);
  return lang === 'ar' ? `صورة ${format} ${number}` : `${format} image ${number}`;
}
