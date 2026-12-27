export type ServiceContentRow = { key: string; titleAr: string; titleEn: string; descriptionAr: string; descriptionEn: string };
export type ServiceContentItem = Omit<ServiceContentRow, 'key'>;
export class ServiceContentError extends Error {}
function validItem(value: unknown): value is ServiceContentItem {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  // Reads accept legacy JSON, but writes replace the entire array using four fields.
  return Object.keys(item).length === 4 && typeof item.titleAr === 'string' && typeof item.titleEn === 'string' && typeof item.descriptionAr === 'string' && typeof item.descriptionEn === 'string';
}
export function hydrateServiceContent(value: unknown): ServiceContentRow[] | undefined {
  if (!Array.isArray(value) || value.length > 20 || !value.every(validItem)) return undefined;
  return value.map((item, index) => ({ key: String(index), titleAr: item.titleAr, titleEn: item.titleEn, descriptionAr: item.descriptionAr, descriptionEn: item.descriptionEn }));
}
export function serializeServiceContent(value: ServiceContentRow[], workflow: boolean): ServiceContentItem[] {
  if (value.length > 20) throw new ServiceContentError('At most 20 items are allowed.');
  return value.map(({ titleAr, titleEn, descriptionAr, descriptionEn }) => {
    if (!titleAr.trim() || !titleEn.trim() || titleAr.length > 120 || titleEn.length > 120 || descriptionAr.length > (workflow ? 1000 : 500) || descriptionEn.length > (workflow ? 1000 : 500) || (workflow && (!descriptionAr.trim() || !descriptionEn.trim()))) throw new ServiceContentError('Check the required bilingual titles and descriptions.');
    return { titleAr, titleEn, descriptionAr, descriptionEn };
  });
}
