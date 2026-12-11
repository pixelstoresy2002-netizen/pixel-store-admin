# Pixel Store Admin

Independent Next.js Admin Dashboard for Pixel Store. It is an HTTP client of
the API; it does not contain Prisma, Neon configuration, Better Auth server
configuration, migrations, API route handlers, or database code.

## Setup

```powershell
Copy-Item .env.example .env.local
npm install
npm run dev
```

Set the only required browser-safe environment variable:

```text
NEXT_PUBLIC_API_BASE_URL=https://api.pixelstoreonline.com
```

For a local integrated setup, point it to the separately running local API,
normally `http://localhost:3000`, while this application uses port `3001`.
Do not put database credentials, Prisma URLs, `BETTER_AUTH_SECRET`, or
`ADMIN_EMAILS` in this repository.

## Authentication

The API owns Better Auth, authorization, and its host-only HttpOnly cookie.
This app creates a Better Auth browser client against `NEXT_PUBLIC_API_BASE_URL`
and sends all API requests with `credentials: 'include'`. It performs client
session checks only; protected API calls remain the authorization authority.
No tokens or session state are stored in localStorage, and this app does not
attempt server-side cookie inspection. A 401 or 403 from a protected API call
returns the user to the login presentation; the API still determines whether a
new session is authorized.

For local development use one hostname consistently. `localhost` and
`127.0.0.1` are different sites, so mixing them can prevent the API's
`SameSite=Lax` session cookie from being sent. The deployed Admin and API are
sibling subdomains under the same site; exact configured API CORS/trusted Admin
origins are still required.

## Live operations

The current client uses the documented API envelopes (`{ requestId, data }` or
`{ requestId, error }`) and preserves the request ID when present.

- `GET /api/admin/products?includeReferences=true`
- `POST /api/admin/products`
- `PATCH /api/admin/products` with `expectedUpdatedAt`
- `GET /api/admin/customer-requests`
- `PATCH /api/admin/customer-requests` with `expectedUpdatedAt`

Products support the API's currently implemented basic creation and supported
metadata updates. Customer requests support status and internal-note updates.
Prices, product media, offers, taxonomy, banners, services, and settings have
no corresponding Admin mutation endpoint in the API yet. Their dashboard
navigation remains visible but is explicitly unavailable in live mode; it never
simulates persistence or falls back to mock/localStorage records.

## Contract synchronization

The HTTP contracts are intentionally local TypeScript representations, not
imports from the API repository. Update this client after reviewing the API's
versioned OpenAPI document at `https://api.pixelstoreonline.com/openapi.json`
and API implementation/documentation. Preserve UUID references and pass the
server-returned `updatedAt` value unchanged as `expectedUpdatedAt` for mutations.

## Verification

```powershell
npm run typecheck
npm run lint
npm test
npm run build
```

Deploy this repository as a separate Vercel project for
`admin.pixelstoreonline.com`. Configure only `NEXT_PUBLIC_API_BASE_URL`; API
secrets stay in the API deployment project.
