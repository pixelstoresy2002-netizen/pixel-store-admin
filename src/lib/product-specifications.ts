import { fetchAttributeReferences, type AttributeReferences } from './attribute-references.ts';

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
