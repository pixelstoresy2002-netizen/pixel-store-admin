import { apiBaseUrl } from './api.ts';

export const SUPPORTED_MVP_COMMIT = 'f42833ec64588a6a5d147d881fd910feaaf71123';

// Both builds were reviewed against the Admin contracts. Add SHAs only after review.
const reviewedCommits: ReadonlySet<string> = new Set([
  SUPPORTED_MVP_COMMIT,
  'edc2b33f3c6a5fc1aba0eabfcf91429aacb9a005',
]);

/** The public version endpoint is unenveloped; unknown or newer builds fail closed. */
export async function verifyBackendMvp(): Promise<boolean> {
  try {
    const response = await fetch(`${apiBaseUrl}/api/version`, { credentials: 'omit', cache: 'no-store', redirect: 'error' });
    if (!response.ok) return false;
    const data: unknown = await response.json();
    if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
    const { source, commit } = data as Record<string, unknown>;
    return source === 'VERCEL_GIT_COMMIT_SHA' && typeof commit === 'string' && reviewedCommits.has(commit);
  } catch { return false; }
}
