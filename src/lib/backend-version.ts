import { apiBaseUrl } from './api.ts';

export const SUPPORTED_MVP_COMMIT = 'edc2b33f3c6a5fc1aba0eabfcf91429aacb9a005';

/** The public version endpoint is unenveloped; unknown or newer builds fail closed. */
export async function verifyBackendMvp(): Promise<boolean> {
  try {
    const response = await fetch(`${apiBaseUrl}/api/version`, { credentials: 'omit', cache: 'no-store', redirect: 'error' });
    if (!response.ok) return false;
    const data: unknown = await response.json();
    return data !== null && typeof data === 'object' && !Array.isArray(data) &&
      (data as Record<string, unknown>).source === 'VERCEL_GIT_COMMIT_SHA' &&
      (data as Record<string, unknown>).commit === SUPPORTED_MVP_COMMIT;
  } catch { return false; }
}
