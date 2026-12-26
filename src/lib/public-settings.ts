import { apiRequest } from './api.ts';
import type { Bilingual } from '../types/api.ts';

export type PublicSettings = {
  storeName: Bilingual;
  storeDescription: Bilingual;
  usdToSypRate: number;
  contact: { phone: string | null; whatsapp: string | null; email: string | null; address: Bilingual; facebook: string | null; instagram: string | null };
};

export class InvalidSettingsResponse extends Error {}
function object(value: unknown): value is Record<string, unknown> { return value !== null && typeof value === 'object' && !Array.isArray(value); }
function bilingual(value: unknown): value is Bilingual { return object(value) && typeof value.ar === 'string' && typeof value.en === 'string'; }
function nullableString(value: unknown): value is string | null { return value === null || typeof value === 'string'; }

export function normalizePublicSettings(data: unknown): PublicSettings | null {
  if (!object(data) || !Object.hasOwn(data, 'settings')) throw new InvalidSettingsResponse('Invalid public settings response');
  const settings = data.settings;
  if (settings === null) return null;
  if (!object(settings) || !bilingual(settings.storeName) || !bilingual(settings.storeDescription) ||
      !Number.isSafeInteger(settings.usdToSypRate) || !object(settings.contact) ||
      !nullableString(settings.contact.phone) || !nullableString(settings.contact.whatsapp) ||
      !nullableString(settings.contact.email) || !bilingual(settings.contact.address) ||
      !nullableString(settings.contact.facebook) || !nullableString(settings.contact.instagram)) {
    throw new InvalidSettingsResponse('Invalid public settings response');
  }
  return settings as PublicSettings;
}

export async function fetchPublicSettings(signal?: AbortSignal): Promise<PublicSettings | null> {
  const response = await apiRequest<unknown>('/api/content?section=settings', {}, signal);
  return normalizePublicSettings(response.data);
}
