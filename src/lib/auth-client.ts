'use client';

import { createAuthClient } from 'better-auth/react';
import { apiBaseUrl } from './api';

/** The API owns the host-only HttpOnly session cookie; this client never stores a token. */
export const authClient = createAuthClient({ baseURL: apiBaseUrl, fetchOptions: { credentials: 'include' } });
