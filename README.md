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

The product editor targets the backend's LAP-92/90 contracts: Arabic-first
creation with optional English text and server-generated SKU, followed by
supported metadata and single-axis variant PATCH updates. The backend's create
route accepts only basic product fields and creates them visible by default.
New variant-enabled product creation is blocked before POST until the API has a
verified atomic or unpublished creation path. Existing hidden products can still
be configured through versioned variant PATCH requests. Variant publication
remains blocked until the coordinated backend release. The deployed production
API does not yet have these contracts; deploy the compatible API before using
the new editor for product mutations.

Existing products with a complete structured-attribute list from the Admin API
can edit ordered Arabic name/value rows, optional English labels for newly
resolved shared records, and product association membership through versioned
`PATCH /api/admin/products`. The PATCH sends the complete association list only
when attributes change. The API does not expose a global definition/value picker
or shared-label editing endpoint. New products add attributes only after their
basic POST, and an API that omits attribute data leaves this editor read only.
Legacy `extraSpecs` is not returned in the Admin product DTO and is never sent
by this editor; the backend preserves it separately.

Customer requests display the inquiry-time product name, selected variant when
present, and USD/SYP/rate snapshots. Status and internal-note updates remain
versioned Admin API operations. Product-level price
updates, product media changes, merchandising updates, offers, taxonomy,
banners, services, and settings have no corresponding Admin mutation field or
endpoint in the verified API contract. Existing media and merchandising values
are displayed read only, and variant image overrides can select an existing
product image. Unsupported dashboard screens remain explicitly unavailable;
they never simulate persistence or fall back to mock/localStorage records.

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
