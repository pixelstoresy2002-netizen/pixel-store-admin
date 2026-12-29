import { apiBaseUrl } from './api.ts';

export const SUPPORTED_MVP_COMMIT = '9fd944caf246eb821b17c4eaea9adc3ad96c18fa';

// Exact deployments reviewed against the Admin contracts; evidence is in ADMIN_WRAP_UP.md.
const reviewedCommits: ReadonlySet<string> = new Set([
  SUPPORTED_MVP_COMMIT,
  'f42833ec64588a6a5d147d881fd910feaaf71123',
  'edc2b33f3c6a5fc1aba0eabfcf91429aacb9a005',
]);

/** The public version endpoint is unenveloped; unknown or newer builds fail closed. */
export async function verifyBackendMvp(): Promise<boolean> {
  try {
    const response = await fetch(`${apiBaseUrl}/api/version`, { credentials: 'omit', cache: 'no-store', redirect: 'error' });
    if (response.status !== 200) return false;
    const data: unknown = await response.json();
    if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
    const { source, commit } = data as Record<string, unknown>;
    return source === 'VERCEL_GIT_COMMIT_SHA' && typeof commit === 'string' && reviewedCommits.has(commit);
  } catch { return false; }
}
