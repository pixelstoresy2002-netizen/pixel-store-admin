// The published create schemas accept lowercase ASCII, digits and single hyphens (120 characters).
const arabic: Record<string, string> = {
  ا: 'a', ب: 'b', ت: 't', ث: 'th', ج: 'j', ح: 'h', خ: 'kh', د: 'd', ذ: 'dh',
  ر: 'r', ز: 'z', س: 's', ش: 'sh', ص: 's', ض: 'd', ط: 't', ظ: 'z', ع: 'a',
  غ: 'gh', ف: 'f', ق: 'q', ك: 'k', ل: 'l', م: 'm', ن: 'n', ه: 'h', و: 'w',
  ي: 'y', ة: 'h', ى: 'a', ء: 'a',
};

export function creationSlug(name: string, key: string) {
  if (!/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(key)) throw new Error('Invalid draft key');
  const prefix = Array.from(name.normalize('NFKD').toLowerCase().replace(/\p{M}|ـ/gu, ''), ch =>
    arabic[ch] ?? ch).join('').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
  const suffix = key.toLowerCase().replaceAll('-', '');
  return (prefix.slice(0, 119 - suffix.length).replace(/-+$/, '') || 'item') + '-' + suffix;
}
