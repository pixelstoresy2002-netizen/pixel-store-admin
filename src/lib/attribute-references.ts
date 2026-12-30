import { selectorPageSize } from './pagination.ts';
import { apiRequest } from './api.ts';
import type { Pagination } from '../types/api.ts';

export type AttributeReference = { definitionId: string; valueId: string; name: { ar: string; en: string | null }; value: { ar: string; en: string | null } };
export type AttributeReferences = { items: AttributeReference[]; pagination: Pagination };
export class InvalidAttributeReferences extends Error {}

function object(value: unknown): value is Record<string, unknown> { return value !== null && typeof value === 'object' && !Array.isArray(value); }
function label(value: unknown): value is AttributeReference['name'] {
  return object(value) && typeof value.ar === 'string' && (typeof value.en === 'string' || value.en === null);
}
function reference(value: unknown): value is AttributeReference {
  return object(value) && typeof value.definitionId === 'string' && typeof value.valueId === 'string' && label(value.name) && label(value.value);
}
export function normalizeAttributeReferences(value: unknown): AttributeReferences {
  if (!object(value) || !Array.isArray(value.items) || !value.items.every(reference) || !object(value.pagination)) throw new InvalidAttributeReferences('Invalid attribute references response');
  const { page, limit, total, totalPages } = value.pagination;
  if (![page, limit, total, totalPages].every(Number.isSafeInteger) || (page as number) < 1 || (page as number) > 10000 ||
      (limit as number) < 1 || (limit as number) > 50 || (total as number) < 0 || (totalPages as number) < 0 || value.items.length > (limit as number)) {
    throw new InvalidAttributeReferences('Invalid attribute references response');
  }
  return { items: value.items, pagination: { page: page as number, limit: limit as number, total: total as number, totalPages: totalPages as number } };
}

export async function fetchAttributeReferences(page: number, signal?: AbortSignal, limit = selectorPageSize): Promise<AttributeReferences> {
  if (!Number.isSafeInteger(page) || page < 1 || page > 10000) throw new InvalidAttributeReferences('Invalid attribute reference page');
  const response = await apiRequest<unknown>(`/api/admin/attributes?page=${page}&limit=${limit}`, {}, signal);
  return normalizeAttributeReferences(response.data);
}
