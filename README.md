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

Open `http://localhost:3001/login`. The development launcher listens on
`127.0.0.1:3001` and accepts the exact HTTP host `localhost:3001`. It enables
Next.js rewrites for the Admin's API paths to the fixed production API. Both
Better Auth and the central client use the localhost origin, including the
release and OpenAPI reads. No local API, certificate or server secret is needed.

For a production build, the direct API origin defaults to:

```text
NEXT_PUBLIC_API_BASE_URL=https://api.pixelstoreonline.com
```

The development rewrites are disabled for builds, production servers and Vercel.

## Dashboard routes

Each path below is a filesystem page. An edit URL uses the Backend record's UUID. Open a link in a new tab or reload it to load that screen independently.

| Workflow | List or overview | Create | Edit |
| --- | --- | --- | --- |
| Sign in | `/login` | | |
| Dashboard analytics | `/` | | |
| Products, including variants, attributes and gallery | `/products` | `/products/new` | `/products/[id]/edit` |
| Taxonomy entry | `/taxonomy` redirects to `/taxonomy/categories` | | |
| Categories and subcategories | `/taxonomy/categories` | `/taxonomy/categories/new` | `/taxonomy/categories/[id]/edit` |
| Brands | `/taxonomy/brands` | `/taxonomy/brands/new` | `/taxonomy/brands/[id]/edit` |
| Use-case tags and category relationships | `/taxonomy/use-case-tags` | `/taxonomy/use-case-tags/new` | `/taxonomy/use-case-tags/[id]/edit` |
| Customer requests and historical snapshots | `/requests` | | `/requests/[id]/edit` |
| Offers and schedules | `/offers` | `/offers/new` | `/offers/[id]/edit` |
| Banners | `/banners` | `/banners/new` | `/banners/[id]/edit` |
| Services and ordered galleries | `/services` | `/services/new` | `/services/[id]/edit` |
| Managed media | `/media` | `/media/upload` | |
| Store settings | `/settings` | | `/settings/edit` |

### Source layout

```text
src/
  app/
    layout.tsx, globals.css, not-found.tsx
    login/page.tsx
    (dashboard)/
      layout.tsx, loading.tsx, error.tsx, page.tsx
      products/, taxonomy/, requests/, offers/, banners/, services/, media/, settings/
  components/
    DashboardShell.tsx, EditorBack.tsx, RecordLoader.tsx
    admin/                       shared fields, pickers, galleries and presentations
  features/
    overview/                    DashboardOverview.tsx
    products/                    ProductList.tsx, ProductEditor.tsx, fields.tsx, data.ts
    requests/                    RequestList.tsx, RequestEditor.tsx, presentation.ts
    resources/                   ResourceList.tsx, ResourceEditor.tsx, presentation.ts
    media/                       MediaList.tsx, MediaUpload.tsx, UploadReceipt.tsx, copy.ts
    settings/                    Settings.tsx
  providers/dashboard.tsx
  hooks/                         use-draft-navigation.ts, use-management-route.ts
  lib/                           API, authentication, contracts, serialization and tests
  types/api.ts
```

The root layout provides global styles and fonts. The dashboard layout owns the session boundary, sidebar, header, language and navigation guards. Server pages pass route parameters to client screens. Each screen makes its own protected browser requests with the central API client. The media layout holds a successful upload receipt in memory until the user leaves the media section.

Filters, sort order and pagination live in the list URL. Editor links carry a collection-scoped `from` return URL. Completing or canceling an editor returns to that list and reloads its current data. Product variants and attributes remain part of the product save. Direct edits use the protected paginated collection until they find the requested UUID or reach its end. Product references are fetched on the first lookup page only. The sidebar disables speculative prefetch of management pages.

## Authentication

The API owns Better Auth, authorization, and its host-only HttpOnly cookie.
Better Auth and protected Admin reads use `credentials: 'include'`. The app performs client
session checks only; protected API calls remain the authorization authority.
No tokens or session state are stored in localStorage, and this app does not
attempt server-side cookie inspection. A 401 from a protected API call returns
the user to the login presentation. A 403 is shown as an API error instead of
being treated as a missing session; the API remains the authorization authority.

In development the browser receives the API's original `Set-Cookie` on a
localhost response. Use a browser that supports Secure cookies on localhost.
The proxy forwards cookies in the Backend's `pixel-store-admin` namespace
(including Secure-prefixed cookies) and the browser's real `Origin`; the API
must trust `http://localhost:3001` for Better Auth and permit it for Admin
operations. Auth and protected responses use `Cache-Control: private, no-store`.
Production uses the API's host-only cookie directly from the deployed Admin.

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
operation before mutation. Existing families use a versioned PATCH for visibility or
variant changes. The API enforces publication, gallery and offer constraints.

Existing products with complete structured attributes can prepare ordered
association changes, select canonical definition/value pairs or enter explicit
text with a `createMissing` choice. New products add attributes after their
basic POST. Before an attribute write the client checks `/api/version` on the
configured API and requires a reviewed MVP commit. The backend owner confirms
that this release preserves legacy `extraSpecs` and omitted variants.
The versioned PATCH replaces associations only when attributes change.

Customer requests display the inquiry-time product name, selected variant when
present, and USD/SYP/rate snapshots. Status and internal-note updates remain
versioned Admin API operations. Product price, merchandising, laptop specs,
tag associations and galleries use versioned product PATCH updates. Admin
management screens use the documented taxonomy, offers, banners, services,
settings, media and analytics endpoints. A managed image must be READY before
attachment; PENDING uploads need manual reconciliation. Admin writes
require a reviewed backend build. See the release review procedure in
[ADMIN_WRAP_UP.md](ADMIN_WRAP_UP.md).

## Contract synchronization

**LAP-109, reviewed 2026-12-29.** The production Backend reported
`9fd944caf246eb821b17c4eaea9adc3ad96c18fa`. Its API source and Prisma tree
match the accepted `f42833ec` release. Both published JSON documents matched
the complete OpenAPI and Postman output generated from that baseline.
Before each guarded write the Admin requires HTTP 200 from the configured
`/api/version`, source `VERCEL_GIT_COMMIT_SHA`, and an exact reviewed SHA.
Previous reviewed releases remain supported. See the [release comparison](https://github.com/pixelstoresy2002-netizen/pixel-store-api/compare/f42833ec64588a6a5d147d881fd910feaaf71123...9fd944caf246eb821b17c4eaea9adc3ad96c18fa)
and the [local verification record](ADMIN_WRAP_UP.md#lap-109).

The published inventory has 10 Admin GET, 6 POST and 7 PATCH operations across
10 path templates. It has no DELETE operation. Use versioned PATCH to hide a
product, archive an eligible category/brand/tag, banner or service, or disable
an offer. Detaching an owned gallery image preserves its managed asset.
Permanent removal requires a separately reviewed Backend release with an
explicit method, target, reference policy, concurrency rules and response.
See the [OpenAPI specification](https://api.pixelstoreonline.com/openapi.json)
and [Postman collection](https://api.pixelstoreonline.com/postman-collection.json).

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
