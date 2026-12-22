export const apiBaseUrl = (process.env.NEXT_PUBLIC_API_BASE_URL || 'https://api.pixelstoreonline.com').replace(/\/$/, '');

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
      headers: { accept: 'application/json', ...init.headers },
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError('The API could not be reached.', 0);
  }
  let body: ApiEnvelope<T>;
  try { body = await response.json() as ApiEnvelope<T>; } catch { throw new ApiError('The API returned an invalid response.', response.status, response.headers.get('x-request-id') ?? undefined); }
  const requestId = body.requestId ?? response.headers.get('x-request-id') ?? undefined;
  if (!response.ok || body.data === undefined) {
    if (invalidatesSession(response.status) && typeof window !== 'undefined') {
      window.dispatchEvent(new Event('pixel-store-admin-session-invalid'));
    }
    throw new ApiError(body.error?.message || 'The API request failed.', response.status, requestId, body.error?.code);
  }
  return { data: body.data, requestId };
}

export function queryString(values: Record<string, string | number | boolean | undefined>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) if (value !== undefined && value !== '') params.set(key, String(value));
  return params.toString();
}
