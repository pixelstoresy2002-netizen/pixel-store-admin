import { fetchAttributeReferences, type AttributeReferences } from './attribute-references.ts';
import type { AttributeValuePayload } from './product-editor.ts';

export const specificationIdentity = (value: string) => value.trim().replace(/\s+/gu, ' ').toLocaleLowerCase('en-US');

// The backend reuses matching Arabic identities and leaves their translations untouched.
// Check supplied translations before a write so the form cannot report an ignored edit as saved.
export async function resolveTranslatedSpecifications(items: AttributeValuePayload[]): Promise<AttributeValuePayload[]> {
  const translated = items.filter((item): item is Extract<AttributeValuePayload, { nameAr: string }> =>
    'nameAr' in item && Boolean(item.nameEn || item.valueEn));
  if (!translated.length) return items;
  const invalid = 'The specification matches could not be verified. Retry before saving.';
  const mismatch = 'The English translation differs from the saved specification. Check it or leave the English field blank to reuse the saved translation.';
  const seen = new Set<string>();
  const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
  const definitions = new Map<string, string>();
  const values = new Map<string, string>();
  let total: number | undefined;
  for (let page = 1; ; page++) {
    const result = await fetchAttributeReferences(page, undefined, 50);
    const meta = result.pagination;
    if (meta.page !== page || meta.limit !== 50 || (total !== undefined && meta.total !== total) ||
        (meta.totalPages !== Math.ceil(meta.total / meta.limit) && !(meta.total === 0 && meta.totalPages === 1)) || meta.totalPages > 10000 ||
        result.items.length !== Math.min(50, meta.total - (page - 1) * 50)) throw new Error(invalid);
    total = meta.total;
    for (const ref of result.items) {
      if (!uuid.test(ref.definitionId) || !uuid.test(ref.valueId) || !ref.name.ar.trim() || !ref.value.ar.trim() || seen.has(ref.valueId)) throw new Error(invalid);
      seen.add(ref.valueId);
      for (const item of translated) {
        if (specificationIdentity(item.nameAr) !== specificationIdentity(ref.name.ar)) continue;
        const name = specificationIdentity(item.nameAr);
        if (definitions.has(name) && definitions.get(name) !== ref.definitionId) throw new Error(invalid);
        definitions.set(name, ref.definitionId);
        if (item.nameEn && specificationIdentity(item.nameEn) !== specificationIdentity(ref.name.en ?? '')) throw new Error(mismatch);
        if (specificationIdentity(item.valueAr) !== specificationIdentity(ref.value.ar)) continue;
        if (values.has(name) && values.get(name) !== ref.valueId) throw new Error(invalid);
        values.set(name, ref.valueId);
        if (item.valueEn && specificationIdentity(item.valueEn) !== specificationIdentity(ref.value.en ?? '')) throw new Error(mismatch);
      }
    }
    if (page >= meta.totalPages) break;
  }
  return items.map(item => {
    if (!('nameAr' in item)) return item;
    const name = specificationIdentity(item.nameAr);
    const definitionId = definitions.get(name);
    const valueId = values.get(name);
    return definitionId && valueId ? { ...(item.id ? { id: item.id } : {}), definitionId, valueId, sortOrder: item.sortOrder } : item;
  });
}

export const laptopFields = {
  processor: { ar: 'المعالج', en: 'Processor', aliases: ['cpu'] },
  memory: { ar: 'الذاكرة', en: 'Memory', aliases: ['ram', 'ذاكرة الوصول العشوائي'] },
  storage: { ar: 'التخزين', en: 'Storage', aliases: [] },
  display: { ar: 'الشاشة', en: 'Display', aliases: ['screen'] },
} as const;
export type LaptopField = keyof typeof laptopFields;
export const laptopKeys = Object.keys(laptopFields) as LaptopField[];
export const emptyLaptop = { processor: null, memory: null, storage: null, display: null };

// Exact display aliases group related controls without changing either stored record.
export function laptopFieldFor(ar: string, en: string) {
  const names = [ar, en].map(label => label.trim().normalize('NFC').toLowerCase());
  return laptopKeys.find(key => {
    const field = laptopFields[key];
    return [field.en.toLowerCase(), field.ar, ...field.aliases].some(label => names.includes(label));
  });
}

// The directory accepts only page and limit. Search the published pages locally.
export async function specificationPage(page: number, query: string, signal: AbortSignal,
  cache: Map<number, AttributeReferences>): Promise<AttributeReferences & { totalKnown?: boolean }> {
  async function load(number: number) {
    const result = cache.get(number) ?? await fetchAttributeReferences(number, signal);
    signal.throwIfAborted();
    if (result.pagination.page !== number || result.pagination.totalPages > 10000) throw new Error('Invalid specification page');
    cache.set(number, result);
    return result;
  }
  const term = query.trim().toLowerCase();
  if (!term) return load(page);
  const matches: AttributeReferences['items'] = [];
  const first = await load(1);
  let totalKnown = true;
  for (let number = 1; number <= Math.max(1, first.pagination.totalPages); number++) {
    const data = await load(number);
    matches.push(...data.items.filter(item =>
      [item.name.ar, item.name.en, item.value.ar, item.value.en].some(label => label?.toLowerCase().includes(term))));
    if (matches.length > page * first.pagination.limit && number < first.pagination.totalPages) { totalKnown = false; break; }
  }
  const limit = first.pagination.limit;
  return { totalKnown, items: matches.slice((page - 1) * limit, page * limit),
    pagination: { page, limit, total: matches.length, totalPages: Math.ceil(matches.length / limit) } };
}
