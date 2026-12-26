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
attempt server-side cookie inspection. A 401 from a protected API call returns
the user to the login presentation. A 403 is shown as an API error instead of
being treated as a missing session; the API remains the authorization authority.

`http://localhost:3001` and `https://api.pixelstoreonline.com` are cross-site.
A `SameSite=Lax` cookie cannot accompany cross-site fetch requests; a cross-site
session requires an appropriately scoped `SameSite=None; Secure` cookie and a
browser that permits it. Browser third-party cookie restrictions can still block
it. The deployed Admin and API are sibling subdomains under the same site. Exact
Admin origins must also be allowed by API CORS and Better Auth's trusted origins.

## Live operations

The current client uses the documented API envelopes (`{ requestId, data }` or
`{ requestId, error }`) and preserves the request ID when present.

- `GET /api/admin/products?includeReferences=true`
- `POST /api/admin/products`
- `PATCH /api/admin/products` with `expectedUpdatedAt`
- `GET /api/admin/customer-requests`
- `PATCH /api/admin/customer-requests` with `expectedUpdatedAt`
- `GET /api/version` to verify the configured build before newly integrated writes
- `GET`, `POST`, `PATCH /api/admin/taxonomy/{kind}`
- `GET`, `POST /api/admin/media`
- `GET`, `POST`, `PATCH /api/admin/{offers,banners,services}`
- `GET`, `PATCH /api/admin/settings` and `GET /api/admin/analytics`

The product editor targets the backend's LAP-92/90 contracts: Arabic-first
creation with optional English text and server-generated SKU, followed by
supported metadata and single-axis variant PATCH updates. Creating a variant
product uses one atomic POST, after checking the configured API's published
OpenAPI contract; an unavailable or incompatible specification blocks the
operation before mutation. Existing hidden products use versioned variant PATCH
requests. Variant publication remains blocked until the coordinated backend release.

Existing products with complete structured attributes can prepare ordered
association changes, select canonical definition/value pairs or enter explicit
text with a `createMissing` choice. New products add attributes after their
basic POST. Before an attribute write the client checks `/api/version` on the
configured API and requires the verified MVP commit. The backend owner confirms
that this release preserves legacy `extraSpecs` and omitted variants.
The versioned PATCH replaces associations only when attributes change.

Customer requests display the inquiry-time product name, selected variant when
present, and USD/SYP/rate snapshots. Status and internal-note updates remain
versioned Admin API operations. Product price, merchandising, laptop specs,
tag associations and galleries use versioned product PATCH updates. Admin
management screens use the documented taxonomy, offers, banners, services,
settings, media and analytics endpoints. A managed image must be READY before
attachment; PENDING uploads need manual reconciliation. Newly integrated writes
fail closed if the configured backend build cannot be verified. Variant
publication remains restricted until its effective backend flag is known.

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
