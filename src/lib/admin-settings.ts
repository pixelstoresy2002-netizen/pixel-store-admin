import { isApiDateTime } from './api-date-time.ts';
import { ApiError, apiRequest } from './api.ts';
import { verifyBackendMvp } from './backend-version.ts';

export const settingFields = ['storeNameAr', 'storeNameEn', 'storeDescriptionAr', 'storeDescriptionEn', 'usdToSypRate', 'phone', 'whatsapp', 'email', 'addressAr', 'addressEn', 'facebook', 'instagram'] as const;
export type SettingField = typeof settingFields[number];
export type AdminSettings = { id: string; updatedAt: string; createdAt: string; storeNameAr: string; storeNameEn: string; usdToSypRate: number } & Record<Exclude<SettingField, 'storeNameAr' | 'storeNameEn' | 'usdToSypRate'>, string | null>;
export type SettingsDraft = Record<SettingField, string>;
export class SettingsValidationError extends Error {
  readonly field?: SettingField;
  constructor(message: string, field?: SettingField) { super(message); this.field = field; }
}
function object(value: unknown): value is Record<string, unknown> { return value !== null && typeof value === 'object' && !Array.isArray(value); }
export function normalizeAdminSettings(data: unknown): AdminSettings {
  if (!object(data) || !object(data.item)) throw new SettingsValidationError('Invalid settings response');
  const item = data.item;
  if (typeof item.id !== 'string' || !item.id || !isApiDateTime(item.updatedAt) || !isApiDateTime(item.createdAt) ||
      typeof item.storeNameAr !== 'string' || typeof item.storeNameEn !== 'string' || !Number.isSafeInteger(item.usdToSypRate) ||
      !settingFields.filter((key) => !['storeNameAr', 'storeNameEn', 'usdToSypRate'].includes(key)).every((key) => item[key] === null || typeof item[key] === 'string')) throw new SettingsValidationError('Invalid settings response');
  return item as AdminSettings;
}
export function settingsDraft(item: AdminSettings): SettingsDraft {
  return Object.fromEntries(settingFields.map((key) => [key, item[key] === null ? '' : String(item[key])])) as SettingsDraft;
}
export function settingsPatch(item: AdminSettings, draft: SettingsDraft): Record<string, string | number | null> | null {
  const patch: Record<string, string | number | null> = { id: item.id, expectedUpdatedAt: item.updatedAt };
  const initial = settingsDraft(item);
  for (const key of settingFields) {
    if (draft[key] === initial[key]) continue;
    const text = draft[key].trim();
    if (key === 'usdToSypRate') {
      if (!/^[1-9]\d*$/.test(text) || Number(text) > 2147483647) throw new SettingsValidationError('Invalid exchange rate', key);
      patch[key] = Number(text); continue;
    }
    const max = key.startsWith('storeDescription') ? 10000 : key.startsWith('address') ? 1000 : key === 'email' ? 320 : key === 'facebook' || key === 'instagram' ? 2048 : key === 'phone' || key === 'whatsapp' ? 64 : 200;
    if (text.length > max || (!text && (key === 'storeNameAr' || key === 'storeNameEn'))) throw new SettingsValidationError('Invalid field', key);
    if (text && (key === 'facebook' || key === 'instagram')) { let url: URL; try { url = new URL(text); } catch { throw new SettingsValidationError('Invalid social URL', key); } if (!['http:', 'https:'].includes(url.protocol)) throw new SettingsValidationError('Invalid social URL', key); }
    if (text && key === 'email' && !/^[^\s@]+@[^\s@]+$/.test(text)) throw new SettingsValidationError('Invalid email', key);
    patch[key] = text || null;
  }
  return Object.keys(patch).length > 2 ? patch : null;
}
export async function fetchAdminSettings(signal?: AbortSignal): Promise<AdminSettings> { return normalizeAdminSettings((await apiRequest<unknown>('/api/admin/settings', {}, signal)).data); }
export async function saveAdminSettings(item: AdminSettings, draft: SettingsDraft): Promise<AdminSettings> {
  const patch = settingsPatch(item, draft);
  if (!patch) return item;
  if (!await verifyBackendMvp()) throw new SettingsValidationError('API version is not verified');
  const response = await apiRequest<unknown>('/api/admin/settings', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(patch) });
  const data = response.data;
  if (!object(data) || !object(data.item) || data.item.id !== item.id) throw new ApiError('Unconfirmed settings update', 200, response.requestId);
  try { return normalizeAdminSettings(data); }
  catch { throw new ApiError('Unconfirmed settings update', 200, response.requestId); }
}
