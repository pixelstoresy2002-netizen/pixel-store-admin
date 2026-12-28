# Admin MVP integration status

## Dependency security remediation — 2026-12-28

The Phase 6 audit below describes the accepted deployment at `1b8d0d7`. The local remediation targets the two affected direct packages.

| Package | Applicable scope and selected fix |
| --- | --- |
| `better-auth` 1.7.12 → 1.7.16 | The advisory concerns server-side phone-number verification. This Admin imports the React client and uses email sign-in, session reads and sign-out. The API owns the session cookie. 1.7.16 is the first patched stable release and declares support for Next 16 and React 19. Backend exposure depends on its own installed version and enabled plugins; if it uses the phone plugin, the Backend owner should review previously stored unverified numbers as directed by the advisory. [Better Auth advisory](https://github.com/advisories/GHSA-q747-mqgr-4gh7) |
| `postcss` 8.5.3 → 8.5.23 | The direct dev dependency was affected by four advisories in the baseline audit. The application processes repository CSS during builds. No Admin feature accepts CSS for processing. 8.5.18 addresses the reported traversal finding, while 8.5.23 also covers the later source-map advisory. Next 16.4.5 already depends on exactly 8.5.23; the Tailwind PostCSS plugin resolved its own 8.5.34. [Traversal advisory](https://github.com/advisories/GHSA-r28c-9q8g-f849) · [Follow-up advisory](https://github.com/advisories/GHSA-fxqj-rqcc-2cmp) |

**Authentication contract.** Production API release `f42833ec64588a6a5d147d881fd910feaaf71123` publishes Better Auth GET/POST handlers at `/api/auth/{path}`. A signed-out session read returns null, and browser POSTs require a trusted Admin origin. After an authorized deployment, use one isolated session on the approved Admin origin: sign in by email, verify the dashboard and one protected GET after a reload, then sign out and verify the session is null and the protected GET returns 401. The separate Phase 6 content-write/upload plan still requires owner authorization.

**Lockfile review.** The root manifest changes only the two exact pins. Better Auth's pinned core, five adapters and telemetry move to 1.7.16, with `@better-auth/utils` 0.5.1, `@better-fetch/fetch` 1.3.3 and `better-call` 1.4.5. Next reuses the root PostCSS 8.5.23. Tailwind's nested copy and the previously locked versions of `jose`, `@noble/hashes` and `kysely` are preserved. The installed tree matches the reviewed lockfile and passes `npm ls --all`.

**Verification and readiness.** The full npm audit went from two high-severity packages to zero findings at every severity. TypeScript, ESLint, all 146 existing tests plus one new SDK contract regression (147 total), production build and `git diff --check` passed. The SDK regression ran against both the old and new versions with isolated transport. It checks the methods, three auth URLs, sign-in body, included credentials and null-session handling. The new SDK also performed an anonymous, read-only session GET against production and received HTTP 200/null. The isolated build produced a temporary duplicate-lockfile warning; the workspace `next-env.d.ts` retained its SHA-256. The Admin dependency patch is ready for commit and an authorized deployment. Production remains on the previously accepted build until deployment, with authenticated regression checks pending.

## Phase 6 acceptance — 2026-12-28

**Release evidence.** The checkout started clean on `main`, with HEAD and the local `origin/main` reference at `1b8d0d7d4e8795b746db5d40cb71791310c11e89`. Production API `GET /api/version` returned 200 and `f42833ec64588a6a5d147d881fd910feaaf71123` from `VERCEL_GIT_COMMIT_SHA`. OpenAPI 3.1.0 (API 1.0.0), Postman and Swagger returned 200. The 33 method/path pairs agree after accounting for Postman's double-braced path variables. The local client uses the default `https://api.pixelstoreonline.com`; the published frontend bundle contains that origin. Better Auth and protected API calls use included credentials.

On 2026-12-28 the owner confirmed in Vercel that the Production Deployment serving `admin.pixelstoreonline.com` runs commit `1b8d0d7`. The [GitHub status for that commit](https://api.github.com/repos/pixelstoresy2002-netizen/pixel-store-admin/commits/1b8d0d7d4e8795b746db5d40cb71791310c11e89/status) records a successful [Vercel deployment](https://vercel.com/pixelstoresy2002-5692/pixel-store-admin/HA1za1yTyFUDtgqEAYRHxytze4d8). The authenticated read and UI checks below are accepted for this production frontend revision.

**Authentication.** An isolated Codex browser at `https://admin.pixelstoreonline.com` initially showed the session guard. One owner-operated login opened the dashboard. Authenticated GETs on the same-site API returned data envelopes for every module below. Separate anonymous checks returned 200/null on `/api/auth/get-session` and 401 `ADMIN_AUTH_REQUIRED` on all protected lists, settings and analytics. Responses allowed the exact Admin origin with credentials. This run exercised authorized reads; write-origin enforcement was not exercised. No session secrets were copied.

| Module | Authenticated browser and API comparison |
| --- | --- |
| Overview | All ten displayed values agreed with `GET /api/admin/analytics`: 27 products, 27 active, 2 requests, 2 active offers, 3 active services; NEW/CONTACTED/IN_PROGRESS/COMPLETED/CANCELLED = 0/0/0/0/2. The UI showed a zoned server snapshot time. |
| Products and variants | `GET /api/admin/products` returned 27 records across two pages. All 20 first-page SKUs matched the UI. The family A editor showed the three returned variant values and both owned gallery IDs. Its temporary English-name draft survived switching to Arabic and was cancelled locally. |
| Taxonomy | All visible record IDs matched `GET /api/admin/taxonomy/{kind}`: 20 categories, 12 brands and 4 use-case tags. The category list displayed parent relationships. |
| Attributes | `GET /api/admin/attributes` returned five canonical pairs. A displayed picker pair matched the definition ID, value ID and labels. The family A empty state and the stored name/value on product `PXL-ACC-001` matched the product responses. |
| Managed media | All 15 IDs in `GET /api/admin/media` appeared in the library; all returned READY. The product editor exposed the READY picker and owned images. The library showed its loading state. PENDING feedback remains covered by isolated tests. |
| Offers | Four IDs matched `GET /api/admin/offers` (two ACTIVE, one SCHEDULED, one EXPIRED). The test offer editor matched its product, exact schedule and integer-cent price. An unmatched search showed the empty state and reset restored the list. |
| Homepage banners | Five IDs matched `GET /api/admin/banners`. HERO and PROMO filters displayed precisely their three and two records. The temporary HERO editor showed the existing image, kind, title and READY picker. |
| Services | Three IDs matched `GET /api/admin/services`. The cooling service editor exposed five ordered gallery rows with English alt text, the picker and structured content controls. |
| Settings | All twelve displayed editable values matched `GET /api/admin/settings`, including the documented null-to-blank presentation. |
| Customer requests | `GET /api/admin/customer-requests?status=CANCELLED&limit=2` returned the two retained inquiries. For each, product SKU/name and historical USD/SYP/rate values matched the filtered UI; one carried a variant snapshot and the other was simple. Both were left untouched. |

**Visual and interaction checks.** At desktop size (1280-wide browser) the Arabic overview showed the right sidebar and aligned metric cards. The English product table and editor fit the available 1265 CSS pixels. On the narrow browser surface (346 CSS pixels measured), navigation stacked above the content, with no document-level horizontal overflow on the inspected product editor, taxonomy, media, content, settings and requests screens. Tab moved focus from Overview to Products with a visible ring. Observed Arabic RTL, English LTR, labelled forms, expandable pickers, loading, empty and reset states. Editing occurred inline. No modal focus trap was encountered. Session denial was observed before login. Save success, validation/conflict announcements, uncertain outcomes and upload PENDING/retry are covered locally; no live failure was forced.

### Consolidated write proposal — awaiting explicit owner authorization

Use only an owner-approved same-site test environment and fixtures. The IDs below were observed in production; on staging require the owner to confirm the corresponding fixture and baseline. Skip any absent or drifted fixture. Before each change, capture the original editable fields, association IDs, gallery, variants and version through protected GET. All PATCHes include the ID and the latest `expectedUpdatedAt`. Expect 200 with the matching full `data.item`, then verify with the same protected list GET. Restore only our changes, using the version confirmed for our edit. On a concurrent change, stop and reconcile with the owner.

| Record | Proposed operation, expected readback and restoration |
| --- | --- |
| Family A, `pixel-prelaunch-demo-family-a`, ID `17fdcef9-9f6d-478d-b540-651fc797e63a` | One bounded sequence on the test copy via `PATCH /api/admin/products`. **1.** From the confirmed active, untagged, three-variant baseline, set `isActive:false`, attach the existing Office tag `4e80754b-f58d-45a3-b290-eebf9c7cdf29` via `useCaseTagIds`, and swap the order of the first two variants. Keep all three stable IDs, prices, stock, images and active flags. **2.** On this hidden product with an empty attribute baseline, send only `attributeConfiguration:{createMissing:false,items:[{definitionId:"aaa1a806-4c65-4bd7-adf5-28b47b599683",valueId:"e8bb649a-8723-4353-b0da-7e2fc70d2629",sortOrder:0}]}` plus ID/version. This Weight pair is temporary QA data. Check its returned association ID and preservation of variants, tags, gallery and extra specs where exposed. **3.** Restore the original variant order and empty tag list while still hidden; omit the attribute configuration and verify the same association ID survives. **4.** Restore the confirmed empty attributes with `items:[]`, `createMissing:false` and restore the original `isActive:true`. Check all original associations and ordered variant IDs through `GET /api/admin/products`; verify visibility via `GET /api/products/pixel-prelaunch-demo-family-a` in the target environment. No price edits. Stop on a publication gate or offer conflict. |
| Taxonomy relationship, Office tag `4e80754b-f58d-45a3-b290-eebf9c7cdf29` | If independent taxonomy-side write acceptance is required, use the staging copy only. `PATCH /api/admin/taxonomy/use-case-tags`: append existing Laptops category `64fa542b-9889-476a-9738-30e7f09cc6e0` to its full original `categoryIds` set if absent. Verify via `GET /api/admin/taxonomy/use-case-tags`, then restore the exact original set. The product step already tests product-to-tag association. |
| Temporary offer `68bb34b3-c8cc-4e72-8104-2972ef7e9300` | `PATCH /api/admin/offers` with `descriptionEn:"Phase 6 acceptance offer"`. Verify via GET that product ID, schedule, price and enabled state are preserved. Restore the original description, including null. |
| Temporary HERO `bea8fd31-d033-43c7-ba76-dd2b30d5d98d` | `PATCH /api/admin/banners` with `subtitleEn:"Phase 6 acceptance banner"`. Read back with `GET /api/admin/banners?kind=HERO`; verify unchanged image public ID, order, destination and visibility. Restore original subtitle, including null. |
| Cooling service `18d20e93-ccbd-4bb5-b317-29beca90e8ff` | `PATCH /api/admin/services` with `shortDescriptionEn:"Phase 6 acceptance service"`. Read back with `GET /api/admin/services?q=cooling-solutions`; compare image IDs/order/alt text, highlights, steps and visibility. Restore original short description, including null. |
| Fresh fixture [lap-103-acceptance.png](qa/fixtures/lap-103-acceptance.png) | Submit exactly these 3,172 bytes, 32×32 RGB8 PNG, as a single multipart `file` to `POST /api/admin/media` with one new UUID `Idempotency-Key`. SHA-256 `c3f1ae1047839d1b5b5b1c5b536e71fe4549b401333413829974727d81d615fd`. Expect 201 and the receipt ID, public ID, URL, MIME and size. Verify READY, MIME and size via `GET /api/admin/media` and the normal Admin preview. Retain one unattached QA asset with owner approval. No API deletion is documented. |

**Stop conditions.** Stop on an unexpected role, origin or release, 400/401/403/404/409, version drift, changed IDs, incomplete receipts, unexpected collateral changes, network failure or 5xx. Record the sanitized request ID, read back and reconcile; never blindly repeat a mutation or overwrite someone else's changes. For the upload, reconcile PENDING before any replay. At most one separately authorized retry may reuse the same bytes and UUID; a completed replay returns 200 with the same ID. Stop on key conflict. No commercial price/rate/contact changes, request mutations, new inquiries or additional provisioning are part of this plan.

**Local checks and release decision.** TypeScript, ESLint and all 146 isolated tests passed. Production build passed in an isolated copy with the temporary duplicate-lockfile warning. The original `next-env.d.ts` SHA-256 was preserved. Read-only `npm audit` exited 1: two high-severity packages, zero critical. For `better-auth@1.7.12`, npm suggests 1.7.32 ([advisory](https://github.com/advisories/GHSA-q747-mqgr-4gh7)). For build dependency `postcss@8.5.3`, npm suggests 8.5.35 ([advisories](https://github.com/advisories/GHSA-r28c-9q8g-f849)). The acceptance report and fixture are ready for review. Full release sign-off still requires a decision on those advisories and separate owner authorization and completion of the bounded write/upload plan. Recommended Linear updates: mark read/UI acceptance passed on LAP-54/55/56/58/96/97/103, analytics and historical request reads accepted, and remaining write/upload acceptance pending on the relevant tickets. Track dependency remediation separately. No Linear updates were executed.

Phase 6 changed this report and the PNG fixture only. `git diff --check` passed with a line-ending warning. The fixture's PNG signature, chunk CRCs and 32 decoded RGB scanlines were independently checked.

## Deployment and safety

- On 2026-12-27, the production `GET /api/version` returned `f42833ec64588a6a5d147d881fd910feaaf71123` from `VERCEL_GIT_COMMIT_SHA`. No API base URL override was present in the shell or a local environment file. Built clients check their own configured API origin.
- OpenAPI 3.1.0 (API version 1.0.0) and Postman listed the same 33 method/path pairs. Swagger returned HTTP 200. The Postman initial variant example omits IDs and images. Its update example supplies a stable variant ID and `expectedUpdatedAt`.
- Every Admin product, request, resource, settings and upload mutation checks the configured API release before sending. Atomic variant creation also checks the published request schema. Its hidden-create guarantee is attested for the reviewed releases. Wording changes in operation descriptions do not affect the runtime check.
- Release reads omit credentials, disallow redirects and bypass caches. Protected operations retain Better Auth and the central credentialed API client. For version reads the API echoed both tested Admin origins (`http://localhost:3001` and `https://admin.pixelstoreonline.com`); the public OpenAPI allowed `*`.

### Maintaining the release list

1. Read the configured origin's `/api/version`, `/openapi.json` and `/postman-collection.json`. Compare methods, payloads, responses, error codes and concurrency with the last reviewed release.
2. Confirm behavior that schemas cannot prove (including atomic inactive creation and omitted-field preservation) with the Backend release owner or reviewed source. A matching operation count alone is insufficient.
3. Add the exact reviewed SHA in `src/lib/backend-version.ts` and cover it in the release tests. The list includes the previously reviewed `edc2b33f3c6a5fc1aba0eabfcf91429aacb9a005` for compatible rollbacks. Remove revoked builds. Unknown builds, malformed identity and unverifiable origins block writes.
4. Run the isolated tests and authorized reads. Record the evidence here. Exercise write acceptance separately in an authorized environment.

## Module status

| Module | Implementation | Endpoints |
| --- | --- | --- |
| LAP-54 taxonomy | Categories, subcategories, brands and use-case tags: paginated lists, filters, create, edit and archive via active state. Category parent/media IDs and tag category IDs use the documented fields. | `GET`, `POST`, `PATCH /api/admin/taxonomy/{kind}` |
| LAP-54 products | Existing editor plus versioned simple-product price, merchandising, laptop-specification and use-case-tag updates. Product gallery and attributes preserve omitted associations and version tokens. | `GET`, `POST`, `PATCH /api/admin/products`; `GET /api/admin/taxonomy/use-case-tags` |
| LAP-103 media | Managed-media list and guarded JPEG/PNG/WebP upload with size and signature checks, an idempotency key, and PENDING handling. Product and service galleries support ordered attachment of READY media, existing image IDs, alt text and detach without asset deletion. | `GET`, `POST /api/admin/media`; `PATCH /api/admin/products`; `PATCH /api/admin/services` |
| LAP-56 | Protected Admin lists and create/edit/archive or disable flows for offers, banners and services. Service highlights, workflow and gallery updates are supported when existing data can be safely hydrated. | `GET`, `POST`, `PATCH /api/admin/offers`, `/api/admin/banners`, `/api/admin/services` |
| LAP-55 | Protected singleton settings read/update with optimistic concurrency; request status and notes retain existing versioned updates and historical snapshots. | `GET`, `PATCH /api/admin/settings`; `GET`, `PATCH /api/admin/customer-requests` |
| LAP-58 | Protected aggregate counts and status breakdown with loading, error and retry states. Offer count semantics follow the published snapshot definition. | `GET /api/admin/analytics` |
| LAP-96 / LAP-97 | One atomic hidden create. Existing variant families can change visibility via a single versioned PATCH subject to backend publication and offer checks. Attribute changes preserve stable association IDs, order, and omitted fields. | `POST`, `PATCH /api/admin/products`; `GET /api/admin/attributes`; `GET /api/version` |

## LAP-54 Phase 2 — products and taxonomy (2026-12-27)

| Area | Verified behavior |
| --- | --- |
| Products | Protected search, category/brand/condition/visibility filters, five sort keys, both directions and pagination. After a save, the list reloads the current query and recovers the last available page when the result set shrinks. |
| Creation and lifecycle | Arabic-first create with optional English and optional SKU override. The simple-product follow-up uses the returned product as its baseline and only applies requested visibility, stock or condition changes. Existing legacy SKUs can remain unchanged. Product visibility uses a versioned PATCH. |
| Product references and fields | Product filters can include inactive references. The editor offers active replacements and preserves existing associations. Existing controls cover integer-cent prices, up to 20 use-case tags, merchandising, nullable laptop specs and the ordered gallery. Gallery updates retain stored ordering and association IDs. |
| Taxonomy | Categories, subcategories, brands and use-case tags support protected listing, create and versioned update/archive. Creation sends the chosen visibility explicitly. The active category picker supports search, paging, changing/removing a parent and selecting/removing tag associations across pages. It excludes self and direct children as parent choices. The server checks deeper cycles, active references, duplicate identifiers and archive constraints. Conflicts retain drafts and expose a discard-and-reload action. |

- Production identity matched `f42833ec64588a6a5d147d881fd910feaaf71123`. OpenAPI 3.1.0 (API 1.0.0) and Postman each listed 33 operations, including the same product/taxonomy methods. The product schemas are `AdminProductList`, `AdminProductCreateInput`, `AdminProductUpdateInput` and `AdminProduct`. The taxonomy schemas are `AdminTaxonomyList`, `AdminTaxonomyCreate`, `AdminTaxonomyUpdate` and `AdminTaxonomyRecord`.
- Protected endpoints: `GET|POST|PATCH /api/admin/products` and `GET|POST|PATCH /api/admin/taxonomy/{kind}` for `categories`, `brands` and `use-case-tags`. Writes use the existing release check. Product/gallery/tag edits and taxonomy updates retain `expectedUpdatedAt`. The published lifecycle uses `isActive`; hard DELETE is undocumented.
- Public reads: `GET /api/content?section=catalog` returned 20 categories, 12 brands and 4 use-case tags. `GET /api/catalog?limit=1` initially returned 503 `CATALOG_UNAVAILABLE`, then 200 with one item. Counts describe public data only. Anonymous Admin list reads for products and all three taxonomy kinds returned 401 `ADMIN_AUTH_REQUIRED`.
- Acceptance: use an authorized Admin session to verify populated references, parent/tag selections and visibility in both languages. Verify persistence, protected error responses, archive/reference rejection and concurrent updates in authorized staging. No production data was written or uploaded.

## LAP-103 Phase 3 — managed media (2026-12-27)

Production `GET /api/version` identified `f42833ec64588a6a5d147d881fd910feaaf71123` from `VERCEL_GIT_COMMIT_SHA`. OpenAPI 3.1.0 (API 1.0.0), the Postman collection and Swagger returned HTTP 200. The published specification has 33 operations.

| Workflow | Integration |
| --- | --- |
| Library | Protected `GET /api/admin/media` accepts `page` (1–10000) and `limit` (1–50). The Admin requests 20 per page. Both READY and PENDING appear in the library. Attachment pickers show READY entries on each returned page. The contract exposes pagination only, with no media DELETE. |
| Upload | Protected `POST /api/admin/media` requires an allowed origin. The browser sends one multipart `file` through the central credentialed client after validating JPEG/PNG/WebP MIME, signature and the 3 MiB cap. The server chooses the Cloudinary ID. A 201 creation or 200 replay returns `data.item.{id,publicId,url,mimeType,sizeBytes}`; status is confirmed by listing. The UI shows the receipt independently of the subsequent list refresh. |
| Product and service galleries | Versioned `PATCH /api/admin/products` or `PATCH /api/admin/services` sends the complete ordered `galleryConfiguration.items` only when changed, maximum five. Existing entries use owned image `id`; new entries use READY `mediaId`. Nullable `altAr` and `altEn` allow 500 characters each. Empty list detaches all, subject to server reference checks. |
| First product image and variant override | “Make first image” moves the selection to position zero. The public demo's primary image matched its first gallery entry; the contract exposes no separate cover-write field. The variant override uses a saved, owned ProductImage ID (or null); a newly attached image must first be saved to receive that ID. Removing a still-referenced image is blocked. |
| Category and banners | `POST/PATCH /api/admin/taxonomy/categories` and `POST/PATCH /api/admin/banners` accept a selected READY `mediaId`. Category removal is explicit `mediaId: null`; HERO/PROMO creation requires an image. Unchanged associations are omitted on PATCH. Each update keeps `expectedUpdatedAt`. |

**Retry boundary.** Each submitted logical upload gets a random UUID. An unresolved attempt is indexed by configured API, Admin, MIME and file-byte digest. Reselecting identical bytes recovers the same key. Session storage survives reload in the same tab; if it is unavailable, memory covers the current app lifetime only. A confirmed receipt ends the attempt. PENDING requires owner reconciliation before a manual same-key retry. A 409 key conflict is reported without rotating the key or automatically repeating the request.

**Live reads.** An anonymous media list request returned 401 `ADMIN_AUTH_REQUIRED`. The owner's count of 15 READY records has not been independently verified. Public product `pixel-prelaunch-demo-family-a` returned 200 with a two-image gallery; HEAD on its returned primary Cloudinary delivery URL returned 200 `image/jpeg`. This checks public delivery only. No live upload, attachment or deletion was executed.

### One fresh upload — proposed for owner approval

1. Use one original 32×32 RGB PNG of four solid-color squares, `lap-103-acceptance.png`, with filter 0, one uncompressed DEFLATE block and no metadata (3,172 bytes). Confirm authorization, target environment and retention before selecting it.
2. From the approved Admin origin with an allowlisted session, submit one multipart `file` to `POST /api/admin/media` with one UUID `Idempotency-Key`. Record the environment, request ID and managed-media ID, without cookies or credentials.
3. Expect HTTP 201 with the five receipt fields. Find the returned ID on the protected list and confirm READY, PNG MIME and size. Check the returned HTTPS Cloudinary delivery URL by HEAD or normal image preview (200, decodable PNG). Leave the asset unattached.
4. On an ambiguous result, inspect the request ID/list first. At most one owner-authorized replay of the identical bytes with the original UUID is allowed in this plan. A previously completed upload returns 200 with the same managed ID. Stop on PENDING (503) for manual reconciliation or on key conflict (409); never issue a fresh key to force a result.
5. Local validation rejects oversized or mismatched files before POST. Documented server failures include 400 invalid input/image, 413 size, 415 type, 401/403 auth/origin and 503 configuration/availability. No negative live uploads are part of the test. Retain the unattached record as a named QA fixture. Any cleanup requires a separate owner-managed procedure because the published Admin API has no media deletion operation.

Phase 3 files: `src/components/admin/AdminDashboardClient.tsx`, `AdminResourceManager.tsx`, `MediaManagement.tsx`, `ReadyMediaPicker.tsx`, `GalleryEditor.tsx`, `ProductManagement.tsx`; `src/lib/admin-media.ts`, `gallery.ts`, `admin-integrations.test.ts`, `product-management.integration.test.mjs`; and this document.

## LAP-56 Phase 4 — offers, homepage banners and services (2026-12-27)

Production returned HTTP 200 for `/api/version`, `/openapi.json`, `/postman-collection.json` and Swagger `/docs`. The version endpoint identified `f42833ec64588a6a5d147d881fd910feaaf71123` from `VERCEL_GIT_COMMIT_SHA`. OpenAPI 3.1.0, API version 1.0.0, and Postman document the following nine operations. Each list uses `page` and `limit`. Writes require the allowed Admin origin and Better Auth cookie. Each PATCH sends the record ID, the loaded `expectedUpdatedAt` and changed fields. POST returns 201 and PATCH returns 200 with the corresponding Admin item in `data.item`.

| Resource and methods | Confirmed behavior |
| --- | --- |
| `GET/POST/PATCH /api/admin/offers` | Search by `q`, filter by `state`. The UI displays the returned state and server snapshot `asOf`, with UTC shown for the schedule. Creation uses an existing product ID, integer USD cents and explicitly zoned dates. New offers default to disabled. PATCH can toggle `isEnabled`; the product association is immutable. The server checks the product base price, variant eligibility and overlapping enabled windows. |
| `GET/POST/PATCH /api/admin/banners` | Filter by `kind` and `active`. Both HERO and PROMO support bilingual titles, subtitles and destination labels, a documented internal destination, ordering and visibility. Creation uses a READY selection from `GET /api/admin/media`. Metadata edits omit media, preserving the image. Archiving sets `isActive: false`. The server counts inactive records toward the five HERO and two PROMO limits. |
| `GET/POST/PATCH /api/admin/services` | Search by `q`, filter by `active`. Bilingual content, ordered highlights and workflow steps, featured state, ordering and visibility are editable. Each content array supports up to 20 items. Descriptions can be empty on highlights and are required on workflow steps. Gallery updates use up to five ordered owned IDs or READY media IDs and nullable bilingual alt text. Unchanged content and galleries are omitted. Archiving sets `isActive: false`. |

The offer editor rejects invalid calendar dates, including rollover dates, and compares zoned instants. Clearing an existing sort order reports validation. Save errors distinguish field validation, access/origin denial, offer restrictions, banner capacity and conflicts. A malformed save receipt or a receipt for another record retains the draft and blocks resubmission. Closing that draft reloads the list. Service content with unrecognized row properties is protected from lossy replacement. The published lifecycle for these resources has no DELETE.

Phase 4 verification passed TypeScript, ESLint, all 138 isolated tests, a 17-test focused run, an isolated production build and `git diff --check`. The workspace `next-env.d.ts` retained its SHA-256. The build reported a temporary-copy lockfile warning and Git reported line-ending warnings.

### Bounded owner acceptance (pending)

Public `GET /api/content?section=offers`, `section=homepage` and `section=services` returned 200. Each protected list returned 401 `ADMIN_AUTH_REQUIRED` with no session. The following candidates come from those public reads. In the authorized acceptance environment, locate the same fixture on its protected list, confirm owner approval and capture its original fields and version. If it is missing, skip the test. Do not provision a duplicate.

| Proposed record | One reversible PATCH | Expected result and protected readback |
| --- | --- | --- |
| Temporary test offer `68bb34b3-c8cc-4e72-8104-2972ef7e9300` | `PATCH /api/admin/offers` with a temporary English description, ID and current version. Keep price, enabled state and window untouched. | 200, same ID and submitted description. Locate it using `GET /api/admin/offers`; check price, product ID, window and the state supplied for the new `asOf`. |
| Temporary HERO banner `bea8fd31-d033-43c7-ba76-dd2b30d5d98d` | `PATCH /api/admin/banners` with a temporary English subtitle, ID and current version. | 200. Use `GET /api/admin/banners?kind=HERO` to verify the subtitle, unchanged `imagePublicId`, destination, order and visibility. |
| Service `cooling-solutions`, ID `18d20e93-ccbd-4bb5-b317-29beca90e8ff` | On the owner-approved test copy, `PATCH /api/admin/services` with a temporary short English description, ID and current version. | 200. Use `GET /api/admin/services?q=cooling-solutions` to verify the description and compare ordered highlights, workflow, image IDs, alt text and visibility with the baseline. |

Restore each original field (including null) with one PATCH using the version from its confirmed edit, then read back once to confirm restoration. Stop on concurrent changes or an uncertain receipt and reconcile through a protected GET before any further write. This plan needs at most two successful PATCHes per module. Creation, overlap/limit rejection and gallery attachment are covered locally without creating more pre-launch records.

## LAP-55 Phase 5 — store settings and customer requests (2026-12-27)

Production `GET /api/version` returned `f42833ec64588a6a5d147d881fd910feaaf71123` from `VERCEL_GIT_COMMIT_SHA`. The configured client used the production default. OpenAPI 3.1.0 (API 1.0.0), Postman and Swagger returned 200. OpenAPI and Postman list the same five Phase 5 operations. Protected reads require an approved Better Auth session. Both PATCH operations require the allowed Admin origin, record ID, `expectedUpdatedAt` and at least one editable field.

| Endpoint | Deployed contract and local behavior |
| --- | --- |
| `GET /api/admin/settings` | Reads and validates the singleton `data.item` as `AdminSettings`. A missing record (404) and duplicate singleton records (409 on GET) have distinct feedback and retry. |
| `PATCH /api/admin/settings` | `AdminSettingsUpdate` supports `storeNameAr/En`, `storeDescriptionAr/En`, `phone`, `whatsapp`, `email`, `addressAr/En`, `facebook`, `instagram` and integer `usdToSypRate` (1–2147483647). Nullable fields support explicit clearing. Location is represented by bilingual addresses. The release exposes no map URL or coordinates. A valid full 200 receipt for the same record becomes the new baseline, including its version. A stale or unconfirmed write keeps the draft and offers an explicit discard-and-reload. Descriptions and addresses retain line breaks. |
| `GET /api/admin/customer-requests` | Validates `AdminCustomerRequestList`, its pagination and each nested historical snapshot. Supports `q` (120 characters), `status`, `page` (1–10000) and `limit` (1–50). The UI retains server order and recovers the last available page after results shrink. Statuses are NEW, CONTACTED, IN_PROGRESS, COMPLETED and CANCELLED. No sort parameter is published. |
| `PATCH /api/admin/customer-requests` | Explicit save sends changed `status` and/or nullable `adminNotes` (maximum 2000 characters). Only a complete matching `AdminCustomerRequest` receipt confirms success and triggers a list refresh. Errors preserve the draft. The server handles validation and conflicts; no transition graph is published. Product name, SKU, optional variant and currency snapshots come from the inquiry DTO. The decimal-string SYP amount retains integer precision. |

## LAP-58 Phase 5 — dashboard analytics

`GET /api/admin/analytics` supplies the complete `AdminAnalytics` snapshot in `data`. The overview shows total/active products, total requests and all five status counts, active offers, active services, and the zoned `asOf` timestamp. Active products and services use `isActive`. Offers use the enabled schedule including the start and excluding the end, independent of product visibility and discount validity. Zero counts render in both languages. A missing metric or invalid timestamp reaches the error/retry UI. A slower retry cannot replace a newer snapshot.

### Remaining Phase 5 acceptance

Local verification passed TypeScript, ESLint, 146 isolated tests (including eight new tests), a separate 23-test focused run, and an isolated production build. The workspace `next-env.d.ts` retained its original SHA-256. The build reported the expected temporary-copy lockfile warning.

- **Authenticated reads.** In the authorized Admin session read the singleton settings, the filtered request list (`status=CANCELLED`) and analytics. Compare the rendered values to the corresponding response, using the two owner-reported synthetic requests only for readback of their retained snapshots. No credentials or customer details need to be recorded. Anonymous GETs on all three endpoints returned 401 `ADMIN_AUTH_REQUIRED`; that establishes the authentication boundary only.
- **Interactive checks.** Inspect the same screens in Arabic and English, on desktop and mobile. Check keyboard labels, ordering, the status filter, historical amounts, multiline settings and the analytics timestamp. A temporary unsaved settings description may be discarded locally. Leave the retained inquiries untouched.
- **Write acceptance.** The Backend owner already confirmed request status and note writes. No repeat mutation, new inquiry or customer contact is needed. Settings serialization, double-submit protection, conflict recovery and server-authoritative save responses are covered by isolated tests. Any future end-to-end settings write requires explicit owner authorization and a suitable test environment. No change to commercial rates, prices or contact details is needed for this acceptance.

## Remaining verification and owner actions

- Safe reads on 2026-12-27: `GET /api/products/pixel-prelaunch-demo-family-{a,b,c}` returned each matching slug with its enabled axis, three ordered public choices, independent integer-cent prices, stock states and image URLs. All three had empty attribute lists. The first catalog page contained five products with populated attributes, including `rog-strix-g16` and `redragon-k617`.
- Without a dedicated Admin session, `GET /api/admin/products?limit=1`, `/api/admin/attributes?limit=1` and `/api/admin/media?limit=1` each returned 401 `ADMIN_AUTH_REQUIRED`. Complete protected reads of populated products, canonical pairs, and READY media using an authorized session. Public image URLs alone do not establish managed-media status.
- The owner approved variant publication. Public reads establish visibility of existing families. A server-side publication gate or offer conflict can still reject a PATCH. Complete write acceptance on authorized staging for publication, image changes, attribute replacement and conflicts. No production writes, uploads, database access or personal browser profile were used.
- Verify the Admin origin, Better Auth allowlist, Cloudinary configuration and ManagedMedia migration in the target environment. The code handles permission/configuration failures, but these environment settings were not proven by a protected browser session.
- PENDING media uploads require manual reconciliation; the documented API does not provide a reconciliation or asset-deletion operation.
- Category, banner, product and service attachment controls share the paginated READY-media picker; the backend validates readiness and ownership.
- Legacy service highlights/workflow data that does not match the documented bilingual array shape remains uneditable and is omitted from unrelated updates rather than replaced.
- Run authenticated browser QA for Arabic/English, keyboard focus, file upload, category/tag associations, all forms, and conflict handling against an authorized non-production environment. Actual production mutations and uploads were not tested.

## Verification through Phase 3

- `npm run typecheck`: passed.
- `npm run lint`: passed.
- `npm test`: 130 passed, 0 failed. The separately run Phase 3 upload, gallery and attachment regression subset passed 20/20. Tests use isolated API responses and do not mutate production.
- `npm run build`: passed in an isolated copy to protect the existing `next-env.d.ts`; Next.js reported multiple lockfiles because of that temporary copy.
- `git diff --check`: passed, with Git line-ending warnings.

## Phase 1 changes on 2026-12-27

- `src/lib/backend-version.ts`, `variant-create-contract.ts` and `src/components/admin/RequestManagement.tsx` cover deployment compatibility.
- `src/lib/product-editor.ts`, `product-localization.ts`, `src/components/admin/ProductManagement.tsx` and `ProductAttributesEditor.tsx` cover guarded saves, explicit publication, stable variants/images, and canonical or text-based attribute edits.
- Regression tests changed in `src/lib/backend-version.test.ts`, `variant-create-contract.test.ts`, `product-editor.test.ts`, `product-attributes.test.ts`, `attribute-references.integration.test.mjs` and `product-management.integration.test.mjs`.
- Documentation changed in `README.md` and `ADMIN_WRAP_UP.md`.

## Earlier MVP integration files

- `ADMIN_WRAP_UP.md`, `README.md`, `package.json`.
- `src/components/admin/AdminDashboardClient.tsx`, `AdminResourceManager.tsx`, `AdminSettingsView.tsx`, `DashboardOverview.tsx`, `GalleryEditor.tsx`, `MediaManagement.tsx`, `ProductAttributesEditor.tsx`, `ProductManagement.tsx`, `ProductTagPicker.tsx`, `SafeImage.tsx`, `ServiceContentEditor.tsx`.
- `src/lib/admin-integrations.test.ts`, `admin-media.ts`, `admin-resources.ts`, `admin-settings.ts`, `backend-version.test.ts`, `backend-version.ts`, `dashboard-overview.test.ts`, `dashboard-overview.ts`, `gallery.ts`, `product-editor.test.ts`, `product-editor.ts`, `product-localization.ts`, `product-management.integration.test.mjs`, `service-content.ts`.
- `src/types/api.ts`.

Other modified and untracked files visible in Git status predated this integration and were preserved.
