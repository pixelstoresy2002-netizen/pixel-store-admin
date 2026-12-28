const useLocalProxy = process.env.NODE_ENV === 'development' && process.env.PIXEL_CLIENT_LOOPBACK === '1';
export const apiBaseUrl = useLocalProxy ? 'http://localhost:3001' :
  (process.env.NEXT_PUBLIC_API_BASE_URL || 'https://api.pixelstoreonline.com').replace(/\/$/, '');

export type ApiEnvelope<T> = { requestId?: string; data?: T; error?: { code?: string; message?: string } };

export class ApiError extends Error {
  readonly status: number;
  readonly requestId?: string;
  readonly code?: string;

  constructor(message: string, status: number, requestId?: string, code?: string) {
    super(message);
    this.status = status;
    this.requestId = requestId;
    this.code = code;
  }
}

/** A forbidden operation does not establish that the authentication session is invalid. */
export function invalidatesSession(status: number): boolean {
  return status === 401;
}

export async function apiRequest<T>(path: string, init: RequestInit = {}, signal?: AbortSignal): Promise<{ data: T; requestId?: string }> {
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      ...init,
      signal,
      credentials: 'include',
      ...(useLocalProxy && { cache: 'no-store' }),
      headers: { accept: 'application/json', ...init.headers },
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError('The API could not be reached.', 0);
  }
  if (invalidatesSession(response.status) && typeof window !== 'undefined') {
    window.dispatchEvent(new Event('pixel-store-admin-session-invalid'));
  }
  const headerRequestId = response.headers.get('x-request-id') ?? undefined;
  let parsed: unknown;
  try { parsed = await response.json(); } catch { throw new ApiError('The API returned an invalid response.', response.status, headerRequestId); }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new ApiError('The API returned an invalid response.', response.status, headerRequestId);
  }
  const envelope = parsed as Record<string, unknown>;
  const requestId = typeof envelope.requestId === 'string' ? envelope.requestId : headerRequestId;
  if ((envelope.requestId !== undefined && typeof envelope.requestId !== 'string') ||
      (envelope.error !== undefined && (envelope.error === null || typeof envelope.error !== 'object' || Array.isArray(envelope.error)))) {
    throw new ApiError('The API returned an invalid response.', response.status, requestId);
  }
  const body = envelope as ApiEnvelope<T>;
  const message = typeof body.error?.message === 'string' ? body.error.message : undefined;
  const code = typeof body.error?.code === 'string' ? body.error.code : undefined;
  if (!response.ok || body.data === undefined) {
    throw new ApiError(message || 'The API request failed.', response.status, requestId, code);
  }
  return { data: body.data, requestId };
}

export function queryString(values: Record<string, string | number | boolean | undefined>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) if (value !== undefined && value !== '') params.set(key, String(value));
  return params.toString();
}
