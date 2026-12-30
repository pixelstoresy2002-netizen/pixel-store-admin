export const galleryLimit = 5;
export type GalleryImage = { id: string; alt: { ar: string | null; en: string | null } };
export type GalleryDraft = { key: string; previewUrl?: string | null; id?: string; mediaId?: string; altAr: string | null; altEn: string | null };
export type GalleryItem = { id?: string; mediaId?: string; altAr: string | null; altEn: string | null };
export class GalleryValidationError extends Error {}
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function hydrateGallery(images: GalleryImage[] | undefined): GalleryDraft[] | undefined {
  if (!Array.isArray(images) || images.length > galleryLimit || !images.every((image) => image && typeof image.id === 'string' && uuid.test(image.id) && image.alt && (typeof image.alt.ar === 'string' || image.alt.ar === null) && (typeof image.alt.en === 'string' || image.alt.en === null))) return undefined;
  if (new Set(images.map((image) => image.id)).size !== images.length) return undefined;
  return images.map((image) => ({ key: image.id, id: image.id, altAr: image.alt.ar, altEn: image.alt.en }));
}
export function serializeGallery(original: GalleryDraft[], draft: GalleryDraft[], protectedImageIds: string[] = []): { items: GalleryItem[] } {
  if (draft.length > galleryLimit) throw new GalleryValidationError('A gallery can have at most five images.');
  const old = new Set(original.map((item) => item.id)); const seen = new Set<string>();
  const items = draft.map((item) => {
    if (Boolean(item.id) === Boolean(item.mediaId)) throw new GalleryValidationError('Select an existing image or READY media.');
    const id = item.id ?? item.mediaId!;
    const identity = item.id ? 'image:' + id : 'media:' + id;
    if (!uuid.test(id) || seen.has(identity) || (item.id && !old.has(item.id))) throw new GalleryValidationError('Invalid or duplicate gallery image.');
    seen.add(identity);
    if ((item.altAr?.length ?? 0) > 500 || (item.altEn?.length ?? 0) > 500) throw new GalleryValidationError('Image alt text is too long.');
    return { ...(item.id ? { id: item.id } : { mediaId: item.mediaId }), altAr: item.altAr, altEn: item.altEn };
  });
  if (protectedImageIds.some((id) => old.has(id) && !seen.has('image:' + id))) throw new GalleryValidationError('A variant still uses an image removed from the gallery.');
  return { items };
}
