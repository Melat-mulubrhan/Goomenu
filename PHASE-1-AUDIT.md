# MenuNova Phase 1 — Production Readiness Audit

**Audit date:** 2026-11-12  
**Scope:** Existing React/Vite frontend, Express API, MongoDB adapter, authentication, restaurant operations, QR/menu/order flows, staff/attendance, email, tests, and deployment configuration.

## Executive summary

**Not ready for real-restaurant production deployment.** The project has a working React/Vite build and a backend that selects MongoDB outside test mode, refuses to start without a MongoDB URI, and has a basic health check. Several critical workflows are implemented, and the current unit/integration suite passes. However, the application still has tenant-isolation and authorization defects, sensitive staff-data exposure, locally persisted features that do not synchronize across devices, a broken QR print page, incomplete validation, no existing-data migration path, and no verified production deployment.

No application code, data, or deployment settings were changed during this audit. The local `.env` file was not opened. Local `data/` contents, `node_modules/`, and generated `dist/` output were not treated as source-of-truth application code.

## Working features observed

- React Router routes cover marketing, registration, admin, owner, customer menu, kitchen, waiter, staff, QR, and attendance pages.
- The production frontend build succeeds with Vite.
- Express provides API routes for authentication, restaurants, menus, orders, reviews, waiter calls, tables, and operational data.
- Outside `NODE_ENV=test`, `server/db.js` selects MongoDB; missing/unavailable MongoDB prevents backend startup rather than silently selecting the local JSON adapter.
- MongoDB connection setup pings Atlas, creates a normalized-email unique index, and exposes a database health check.
- Owner/admin HMAC bearer tokens, bcrypt password verification, password reset tokens stored as hashes, reset expiry/use checks, basic CORS restrictions, request-size limits, and rate limiting are present.
- Brevo email sending is implemented. Its automated tests mock the provider; actual delivery was not verified.
- Public menu reads and customer order submissions use the API. The order path looks up known menu items and recalculates totals from menu prices. Owner/admin order list and status routes use the backend.
- Restaurant/table CRUD and table-specific QR generation are present. Table numbers are currently encoded into menu URLs.
- Customer order status, waiter dashboards, and kitchen dashboards poll the API at intervals, so database-backed sharing is possible when all clients are configured for the same live backend.
- Vercel SPA fallback rewrites are configured.

## Broken or unreliable behavior

1. **QR print page can fail before producing a QR.** `src/pages/QRPrintPage.jsx` references `found` outside the local fallback block where it is declared. This page is registered as `/qr/print/:restaurantId`; the current build does not catch this runtime reference error.
2. **Table QR URLs do not verify a table.** A menu URL containing a deleted or invalid table value still loads the restaurant menu; the customer menu does not resolve the value against the restaurant's table records. Changing a table number can also leave an old printed QR usable with the old number.
3. **Order validation has a legacy-price bypass.** In `server/routes/orders.js`, an item without an ID is accepted when it has a name, and its client-supplied price is used when no matching menu item is found. This can create orders for items absent from the menu and undermine server-side pricing.
4. **Staff/attendance flows are not consistently server-backed.** Standalone staff management, staff check-in, attendance check-in/review, and related notifications/history use browser `localStorage`. Attendance check-in does not submit to the existing attendance API, so those records/photos are not shared across devices and can disappear with browser storage.
5. **Some UI state is saved locally even when server synchronization fails.** Menu management and several owner operations keep local backups and report that changes were saved locally. This is useful for development/offline behavior but does not constitute shared production persistence; the local copy may diverge from Atlas.
6. **Waiter/kitchen operations are not usable as independent staff roles.** The server token/authorization model supports `admin` and `owner`, not waiter or kitchen identities. Protected waiter/kitchen data and order updates therefore require owner/admin credentials on those devices.

## Security and authorization findings

| Priority | Finding | Evidence / impact |
|---|---|---|
| High | Cross-restaurant waiter-call status update | `PUT /api/waiter-calls/:restaurantId/:callId` authorizes against the restaurant in the URL but updates by call ID without including or verifying `restaurant_id`. This breaks tenant isolation for calls. |
| High | Public staff endpoint exposes private fields | `/api/staff/:restaurantId/public` removes PIN/password/face fields but returns the remaining staff object, including phone and salary/rate fields. The public response should be an explicit allowlist. |
| High | Public registration/profile changes control premium status | Registration accepts caller-provided `isPremium`; restaurant update also accepts it for an owner token. A user can self-assign the premium flag without a payment/admin authorization path. |
| High | Attendance write endpoint is public and trusts caller-supplied identity/details | `POST /api/attendance/:restaurantId` only checks for a staff ID and photo string/size. It does not authenticate a staff member, verify that the staff ID belongs to that restaurant, or independently establish check-in time/status. The current UI does not use this endpoint, but it is exposed. |
| High | Staff PIN is stored as supplied | The staff creation route stores `member.pin` without hashing. The authenticated staff list returns staff rows without stripping PINs; the separate public list strips it, but that does not protect the authenticated response or database contents. |
| Medium | Missing production `AUTH_SECRET` is not rejected | `server/security.js` generates a process-random fallback secret. This invalidates sessions on restart and makes deployment configuration mistakes non-obvious. The README says to set the secret, but startup does not enforce it in production. |
| Medium | Password rules are weak/inconsistent | Registration and reset/change routes accept passwords as short as six characters, while the initial admin provisioner requires twelve. |
| Medium | Order status/trust and request validation need tightening | Several write routes accept unbounded or weakly validated object fields; the legacy no-ID order path trusts client values. |

This table records audit observations, not proof of exploitation. No exploit requests were sent.

## Database and persistence findings

- MongoDB is the production adapter in non-test mode; the local JSON adapter is selected only when `NODE_ENV=test`. This is a sound separation in `server/db.js`.
- The current Mongo connection setup creates only the `restaurants.email_normalized` unique index. There are no explicit indexes/uniqueness constraints for menu-per-restaurant, tables, orders, staff, attendance, or waiter calls.
- The Mongo adapter and several routes read whole collections and filter by restaurant in application code (for example staff, tables, attendance, and reviews). This is inefficient at scale and makes tenant query boundaries harder to audit.
- There is no MongoDB schema validation or migration/provisioning process for the other collections. The project README states that existing records have not been migrated; `data/` is gitignored. Existing local records therefore will not automatically appear in Atlas.
- Menu upsert depends on `restaurant_id` but MongoDB has no unique index for that field, so duplicate menu documents are possible under existing duplicates or concurrent writes.
- Staff rows can contain PINs, phone numbers, salary details, and face-related data. Attendance photos are base64 strings; retention is only partially implemented in browser-local code, not as a server-side policy.
- Large food/profile images are handled as data URLs in frontend state/local storage, while API JSON requests are capped at 2 MB. No production media/object-storage path was found.
- No live Atlas data or existing database contents were inspected. Duplicate legacy records and actual index-creation behavior on the intended Atlas cluster remain unverified.

## Deployment findings

- `vercel.json` configures a Vite build and SPA fallback; `npm run build` succeeds.
- `src/lib/config.js` defaults production API traffic to `https://menunova.onrender.com`; this URL is hard-coded as a fallback. `VITE_API_URL` and `VITE_APP_URL` are documented in the README but are not listed in `.env.example`.
- No Render deployment manifest/configuration was found. The README documents the server command and environment variables, but actual Render environment settings and deployment were not inspected.
- A read-only request to the configured Render `/api/health` endpoint timed out after 15 seconds without a response. This does not distinguish an unavailable service from a cold start or network timeout; production health is **not verified**.
- The API's health route reports database ping status, and startup requires MongoDB. Neither a real Atlas connection nor Brevo delivery was exercised in this audit.
- CORS allows the configured `FRONTEND_URL` and local development origins. The production frontend origin and deployed API origin still need to be set and verified together.
- The frontend build emits a roughly 3.2 MB minified main JavaScript chunk, above Vite's 500 kB warning threshold.
- No deployed endpoint, QR link, or cross-device restaurant workflow was certified.

## Tests and checks run

- `npm test`: **passed, 35 tests**. Tests use the test-only local JSON adapter; they do not prove Atlas connectivity or production authorization behavior.
- `npm run build`: **passed**. Vite reported the large-chunk warning above.
- `npm run lint`: **failed**, reporting **1,210 errors and 15 warnings** across the current source, including unused variables, duplicate object keys, and React hook/static-component rules. The project has no Git metadata in the inspected workspace, so a baseline comparison was unavailable.
- No deployment or production data was modified.

## Missing or incomplete requirements

- Staff-specific authentication and role authorization for waiters and kitchen staff, including restaurant assignment and operation-level permissions.
- Server-backed staff and attendance workflows with appropriate identity checks, cross-device persistence, and privacy/retention rules for photos/face data.
- Validation that a QR's restaurant and table both exist, with a customer-friendly invalid/deleted-table state. Use stable table IDs while maintaining compatibility with printed links.
- A safe local-to-Atlas data migration/reconciliation plan that preserves restaurant IDs, table IDs, existing orders, and QR compatibility. No migration should run without approval.
- Atlas indexes/schema constraints and production-scale query patterns for tenant-scoped collections.
- A documented/set Vercel API origin and verified Render/Atlas deployment.
- Chapa integration is not present; it remains a future feature, as specified.
- Real provider checks for Brevo and production endpoints.

## Files likely to require changes in later phases

**Backend authorization, validation, and persistence**

- `server/security.js`, `server/index.js`, `server/db.js`
- `server/mongoConnection.js`, `server/mongoDb.js`
- `server/routes/auth.js`, `server/routes/restaurants.js`, `server/routes/menu.js`
- `server/routes/orders.js`, `server/routes/operations.js`, `server/routes/reviews.js`
- `scripts/provision-admin.js`
- `tests/integration/api.test.js`, `tests/integration/rateLimit.test.js`, `tests/unit/security.test.js`, `tests/unit/mongoDb.test.js`, with targeted new tests as needed

**Frontend persistence, role flows, and QR behavior**

- `src/lib/config.js`, `src/App.jsx`
- `src/pages/CustomerMenu.jsx`, `src/pages/OwnerDashboard.jsx`, `src/pages/MenuGenerator.jsx`
- `src/pages/OwnerQrGenerator.jsx`, `src/pages/QRPrintPage.jsx`
- `src/pages/WaiterDashboard.jsx`, `src/pages/KitchenDashboard.jsx`, `src/pages/WaiterReports.jsx`
- `src/pages/StaffManagement.jsx`, `src/pages/StaffCheckin.jsx`
- `src/pages/AttendanceCheckin.jsx`, `src/pages/AttendanceLogin.jsx`, `src/pages/AttendanceReview.jsx`, `src/pages/AttendancePage.jsx`
- `src/context/NotificationContext.jsx`, `src/utils/waiterEvents.js`

**Deployment and operator documentation**

- `.env.example`, `vite.config.js`, `vercel.json`, `README.md`
- Add a Render service manifest only if desired after confirming the service settings and secrets.

## Recommended next sequence

1. Fix tenant isolation, public data exposure, premium authorization, order validation, and required production secrets.
2. Define waiter/kitchen identities and restaurant-scoped permissions before wiring their dashboard operations.
3. Establish Atlas indexes and an approved, non-destructive migration plan; make staff/attendance/menu data consistently server-backed.
4. Correct stable table QR URLs and invalid-table handling, then test generated URLs without replacing existing printed codes.
5. Configure Vercel/Render environment variables, verify health/email with access, and resolve lint failures/build-size risks.

The initial read-only Phase 1 pass made no application or deployment changes.

## Phase 1 follow-up — focused remediation

**Review date:** 2026-11-12  
**Scope:** Legacy staff PIN handling, attendance authorization and persistence paths, order idempotency and tenant scoping, QR printing, and waiter/kitchen/owner/admin order permissions.

### Changes and verification

- Successful staff authentication upgrades a legacy plaintext PIN to a bcrypt hash and clears the plaintext value. A current hash takes precedence over any stale legacy PIN. The update is tenant- and staff-scoped, supports the legacy nested staff shape, and does not log credentials. This is a login-time upgrade; no bulk migration was run.
- Attendance writes now require an active staff session for the same restaurant and derive the staff identity from that session. Owners and admins can review/manage attendance but cannot submit check-ins or check-outs for another staff member through the check-in endpoint. The server continues to assign the timestamp and date.
- Staff and attendance API operations use the shared `db` adapter. Outside test mode, `server/db.js` selects MongoDB; the test suite uses the local JSON adapter. No Atlas connection was attempted, so live persistence is not independently verified.
- The customer menu sends an idempotency key and session identifier. The API stores only hashes of those values, replays identical submissions, rejects conflicting re-use, and uses MongoDB's unique `_id` behavior to arbitrate concurrent submissions. Order updates and deletes now include the owning restaurant in their database filters.
- The current `QRPrintPage.jsx` no longer contains the old `found` reference described above. A regression test covers its QR value/print wiring; no live browser print was performed.
- Regression tests cover legacy and nested PIN upgrades, stale PIN rejection, staff-only attendance writes, persistence/reload through the API adapter, concurrent order retries, duplicate order IDs across restaurants, and waiter/kitchen/owner/admin order access.
- Validation: `npm test` passed **46 tests**; `npm run build` passed; targeted ESLint passed for the modified implementation and test files. The production bundle still triggers Vite's large-chunk warning.

### Remaining risks and limitations

- Plaintext PINs on dormant legacy accounts remain stored until a successful login upgrades them. A bulk Atlas migration would require a separately approved and backed-up operation.
- The API and integration tests were not run against MongoDB Atlas. Production persistence depends on valid Atlas credentials/network access and a successful service startup; deployment and production data were not changed.
- The customer order API still permits clients that omit idempotency headers for compatibility. The current customer menu sends both headers, but other clients must do the same to receive duplicate protection.
- Staff PINs may be four digits, and the current lockout/rate-limit maps are process-local. A multi-instance deployment needs a shared rate-limit/lockout store and should consider stronger staff credentials.
- Attendance photos are stored in the database, and a server-side retention policy and actual biometric identity verification were not verified.
- The existing production `AUTH_SECRET` fallback and deployment configuration still need operator verification. No production service, secret, database, or deployment was accessed or changed.

## Phase 1 follow-up — remaining risk review

**Review date:** 2026-11-12  
**Scope:** MongoDB adapter and configuration, staff credential strength and rate limiting, order idempotency, attendance privacy, menu/table QR workflow, and full test/build/lint/responsive verification.

This follow-up supersedes the initial audit's findings where the implementation has since changed. In particular, legacy staff PIN login/migration, attendance authentication, public staff-data filtering, restaurant-scoped order/waiter-call writes, menu table validation, and QR printing were subsequently repaired and covered by regression tests. The initial findings above are retained as the historical baseline.

### Changes and verified results

- Production database selection remains explicit: `NODE_ENV=test` uses local JSON; all other modes use MongoDB and startup requires a successful connection. Mongo integration tests now accept only a configured database name matching `menunova_test_*`, use random per-run records, and remove only those named test rows. No Atlas connection ran in this environment.
- Added optional real-MongoDB integration coverage for restaurant/staff/attendance/order/payroll/menu persistence, restaurant-scoped updates with duplicate order IDs, concurrent unique idempotency inserts, and shared rate-limit increments. `npm run test:mongodb` was skipped because a separate Mongo test URI was not supplied; no credentials were inspected.
- Production rate limiting now uses MongoDB atomic counters with TTL expiry; staff login throttling is keyed by IP, restaurant, and identifier. Rate limiter failure denies requests with 503. Trust proxy is configurable through `TRUST_PROXY_HOPS` and defaults to one hop in production; operators must verify this matches hosting topology.
- New staff PINs must be at least six digits, while existing four-digit accounts remain usable and legacy PIN migration remains login-triggered. Recommended stronger method: individual staff accounts with unique usernames and password credentials (minimum 12 characters, MFA where practical), retaining PIN only as a limited compatibility/fallback flow.
- Menu QR generation now uses stable table IDs; the menu API resolves IDs and legacy table numbers only within the requested restaurant, rejects missing/ambiguous tables, and returns the canonical table label. Table menu/order regression tests cover deleted, foreign, and changed-number references.
- Owner QR printing now prints the app-generated local canvas data, not a third-party QR service URL, and escapes printed restaurant/link content. Source tests and browser viewport inspection pass; no physical-phone scan was possible.
- The customer menu remains the only identified public order-submission client; it sends idempotency and session headers. Backend concurrency tests verify replay and conflict handling with the local adapter; the optional Mongo test exercises unique-key arbitration against real Mongo only when configured.
- Full `npm test`: **47 passed, 0 failed, 1 skipped** (optional Mongo integration). `npm run build`: passed; Vite reports a 3.2 MB minified JS chunk over the 500 kB warning threshold. Targeted backend/test lint passes.
- Browser inspection used a local fixture only. QR generator and menu/error route were checked at 1440×1000, 768×1024, and 390×844 without horizontal overflow. Customer route data could not load without a local API. No phone scanning performed.

### Remaining risks and verification status

- **Atlas behavior is unverified.** Real Mongo tests did not run without an explicitly configured isolated test URI/database. Do not treat adapter tests as evidence of Atlas connectivity, indexes, permissions, or production writes.
- **Mongo `upsert` semantics:** current adapter uses `updateOne` with a filter on `onConflict`, but no unique indexes are provisioned for menu-per-restaurant, payroll IDs, or other application uniqueness assumptions. Adding unique indexes safely requires duplicate inspection and approval; no migration/index cleanup was run.
- **Real order idempotency requires an actual unique Mongo `_id` index** (the Mongo collection default) and a configured real Mongo test. An idempotency header is client-generated and prevents retry duplicates but is not a payment/abuse authorization mechanism. Other external callers may omit these headers for compatibility.
- **Staff credential risks:** six digits reduce guessing risk compared with four, but remain low entropy. Login throttling persists across app instances only when Mongo is available. `rate_limits` counters are process-shared and expire by TTL, but the limiter is a fixed-window counter, not a sliding-window or progressive lockout. Reverse-proxy trust must be configured correctly to avoid shared/forged client IP behavior.
- **Attendance/staff imagery:** staff can only write their own attendance records using a staff bearer token and server-derived times. Attendance photos and staff onboarding face photos/descriptors are still stored as database data; the staff descriptor is randomly generated, not a valid biometric template, and is not used as authentication. Owner-facing staff management can read/display the stored staff photo. Retention, encryption-at-rest settings, access audit/review, consent, and an operational deletion schedule have not been verified. No biometric matching was added.
- **QR scanning on iOS/Android and printer output are unverified**; localhost QR destinations cannot resolve to this computer from a physical phone without a reachable LAN or approved staging origin. Table QR now encodes stable ID for new prints; old table-number QR links remain compatible only while the matching current table number is unique.
- **Project-wide lint remains failing:** latest ESLint run reported **1,162 errors and 8 warnings across 20 files**. Leading error categories are duplicate object keys (666), unused variables (221), hook rule violations (168), `no-empty` (24), and `no-undef` (24); all eight warnings are exhaustive-dependency warnings. Targeted backend/test lint passes. Targeted changed-frontend lint reports 449 errors and 4 warnings, of which 448 errors and all four warnings are in the large `OwnerDashboard.jsx`; one remaining `StaffManagement.jsx` error flags its existing random face-detection simulation.
- **Deployment remains unverified:** no production URL, live health check, deployed environment variable, secret, Mongo cluster, or existing record was accessed. At the time of this 2026-11-12 review, the process-random `AUTH_SECRET` fallback remained; that finding is superseded by the authentication-secret follow-up below.

## Phase 1 follow-up — production authentication secret

**Review date:** 2026-11-13  
**Scope:** `AUTH_SECRET` configuration and startup handling, HMAC bearer-token signing/verification, owner/admin/staff authentication boundaries, and legacy staff PIN migration.

### Security issue found

`server/security.js` generated a random process-local signing secret whenever `AUTH_SECRET` was missing. In production this could allow the service to start with a key not shared across instances; tokens would become unverifiable after restart or between instances. The configuration example also contains a placeholder string that must not be used in production.

### Fixes implemented

- Production startup now validates `AUTH_SECRET` before attempting a database connection. Missing/blank values fail with a clear configuration error; values shorter than 32 bytes, padded with leading/trailing whitespace, or equal to the checked-in example placeholder fail as invalid. The error never includes the configured value.
- Production token signing and verification call the same validated secret accessor; there is no production process-random fallback. `createApp()` also validates the setting when constructed in production.
- Local development and tests retain the per-process random fallback when no secret is configured. Such local tokens naturally expire across restarts; this behavior is not available in production.
- Token verification now requires exactly two non-empty token segments and a JSON object with a finite numeric expiration. HMAC-SHA256 verification remains timing-safe and uses the same configured key as signing.
- README configuration guidance now describes the production requirement and explains that changing the key invalidates active login tokens.
- No `.env` or `.env.example` file was modified or opened for this change. No production credential, database, or deployment was accessed.

### Authentication boundary review

- Owner tokens are issued with the `owner` role and restaurant ID; admin tokens are issued with the `admin` role; staff tokens are issued with `staff`, staff ID, restaurant ID, role, and auth version. Restaurant/role middleware checks the role, tenant, current staff status, and staff role/version before allowing protected actions.
- Existing API tests cover waiter, kitchen, owner, and admin order access, cross-restaurant denial, staff attendance identity, and legacy PIN migration. Those flows were not otherwise changed in this follow-up.
- The token is a custom HMAC-signed bearer format, not a standards-based JWT. Secret rotation invalidates existing tokens, so coordinated rotation/restart and user reauthentication are operational requirements.
- Legacy plaintext PINs continue to upgrade to bcrypt after successful login, and stale plaintext alongside an existing valid hash is cleared after successful hash authentication. Dormant legacy accounts are not bulk-migrated; four-digit legacy PINs remain supported, and PIN authentication still has materially less entropy than a strong individual password or passkey.

### Tests executed

- Focused auth/API regression command (`NODE_ENV=test node --test tests/unit/security.test.js tests/integration/api.test.js`): **41 passed, 0 failed**. Includes missing/invalid production startup subprocess checks, local-development fallback behavior, production-key signing/verification, secret mismatch, malformed/tampered/expired token rejection, and the existing role/tenant/legacy-PIN tests.
- `npm test`: **54 passed, 0 failed, 1 skipped**. The optional real-MongoDB integration test remains skipped because a separate test MongoDB URI was not configured.
- `npm run build`: passed. Vite still warns that the main minified JavaScript chunk is about **3.2 MB**, above the 500 kB advisory threshold.
- Targeted ESLint on `server/security.js`, `server/index.js`, and `tests/unit/security.test.js`: passed.

### Remaining risks and separate verification required

- Runtime validation checks minimum byte length, whitespace padding, and the known placeholder, but cannot prove a value was generated randomly or is unique. Operators must provision a cryptographically random secret of at least 32 bytes via a secret manager and must not use the example placeholder.
- The production environment's actual `AUTH_SECRET` was not inspected; its presence, strength, consistency across instances, backup/rotation procedure, and deployment wiring remain unverified. Confirm these in the deployment platform without sharing the value.
- A production-like staging startup using the intended secret, and a coordinated token-rotation/re-authentication rehearsal, remain to be verified in a separate non-production environment. No production credentials are needed for the code-level checks already performed.
- Legacy four-digit PIN and dormant plaintext-PIN risks remain as described above; bulk migration requires a separately approved, backed-up operation.

## Phase 1 follow-up — legacy staff PIN security

**Review date:** 2026-11-13  
**Scope:** Staff PIN creation, storage, verification, changes, legacy migration, repeated-guess defenses, and associated documentation.

### Findings

- Staff credentials are submitted to `POST /api/staff/:restaurantId`, which hashes new or changed credentials with bcrypt cost 12 and sets the stored plaintext `pin` field to `null`. Staff list/login responses omit both plaintext PIN and hashes.
- Older staff records may still have a plaintext top-level `pin` or nested `member.pin`. Staff login accepts it only after matching the staff identity within the requested restaurant. Correct login conditionally replaces the matching plaintext value with a bcrypt hash and clears the plaintext; a concurrently migrated hash is retained. An incorrect PIN does not mutate the record. Explicitly changing the credential stores a bcrypt hash and clears plaintext.
- Migration is **safe for accounts that use it but not complete**: dormant legacy records remain plaintext until a successful login or authorized credential update. Four-digit legacy PINs remain accepted for compatibility and are low-entropy even after hashing.
- Staff creation in the Owner Dashboard had a four-digit UI policy and sample-PIN generator, despite the API's 6–12 digit rule. That made normal UI-created staff accounts conflict with the API policy. This is corrected below.
- A separate owner dashboard quick-lock remains four digits and uses a client-side SHA-256 value in local storage; its endpoint also stores a bcrypt hash on the restaurant record. It is not the staff PIN or owner/admin API authentication factor and should not be treated as a security boundary. It remains a separate risk.
- The test-only local database's seeded restaurant PIN was plaintext. It now seeds a bcrypt hash. This was a source fixture change only; no existing local or production data was inspected or modified.

### Changes implemented

- Added a broad per-IP staff-login limiter (30 requests/minute by default) in addition to the existing five-attempt/15-minute limiter keyed by IP, restaurant, and normalized staff identifier. Production uses the shared Mongo-backed limiter; the test adapter remains process-local. Rate-limit failures remain fail-closed.
- Updated Owner Dashboard staff creation, credential edits, validation, and sample-account PIN generation to comply with the API's 6–12 digit staff-PIN policy. Existing staff can keep their PIN unless explicitly changed; no PIN was reset.
- Added regression assertions that wrong legacy PINs return the generic authentication error and leave plaintext unchanged, correct legacy login migrates it, existing hashes continue to work, and attempts spread across different staff identifiers hit the IP limit.
- Updated the test-only restaurant seed PIN to bcrypt and added coverage that it is stored as a hash.
- Updated README API descriptions and migration guidance, including the gradual account-preserving migration process and separate owner quick-lock caveat.

### Changed files

- `server/routes/operations.js`
- `server/localDb.js` (test-only seed)
- `src/pages/OwnerDashboard.jsx`
- `tests/integration/api.test.js`
- `tests/unit/localDb.test.js`
- `README.md`
- `PHASE-1-AUDIT.md`

### Tests and validation

- Staff PIN API regression tests: **30 passed, 0 failed** before the full suite, including wrong-PIN/no-mutation, successful migration, and identifier-spray rate-limit assertions.
- `npm test`: **54 passed, 0 failed, 1 skipped**. The optional MongoDB integration test was skipped because a dedicated non-production test URI was not configured.
- `npm run build`: passed; Vite reports the existing main bundle size warning (about 3.2 MB, above its 500 kB advisory threshold).
- Full ESLint: **1,162 errors and 8 warnings across 20 files**. The diagnostics are repository-wide, led by duplicate object keys (666), unused variables (221), hook rule violations (168), `no-empty` (24), and `no-undef` (24). Targeted lint for changed backend/test files passes. Targeted lint for `OwnerDashboard.jsx` reports its existing 448 errors and 4 warnings; no UI lint cleanup was included in this PIN-focused change.

### Safe migration path and remaining risks

- Continue the existing no-reset, opportunistic migration: successful legacy authentication keeps the staff member's existing PIN, hashes it, and clears plaintext. Managers can also set a new PIN through the authenticated staff-management API after coordinating with the employee. Do not bulk-hash/reset production accounts without explicit approval, a verified backup, a restored-copy rehearsal, and account/record reconciliation.
- No production database, credentials, environment files, deployment settings, or data were accessed or modified. Real MongoDB/Atlas atomic-update and shared-rate-limit behavior remains unverified because no isolated Mongo test database was provided.
- Dormant plaintext records cannot be counted or ruled out without an approved read-only inventory of a non-production copy or separately authorized production audit. They remain possible until individually used or changed.
- Four-digit legacy PIN entropy remains weak; bcrypt protects stored values but does not increase PIN entropy. Plan a staged, staff-notified credential-strengthening policy rather than silently rejecting existing PINs.
- Fixed-window rate limiting can permit additional attempts around window boundaries and is dependent on correct proxy IP configuration and production Mongo availability. Verify deployment proxy topology and shared limiter health in staging.
- The separate four-digit owner quick-lock is client-side and does not protect server-side operations; its role and server authorization fixes are reviewed in the next follow-up.

## Phase 1 follow-up — Owner Dashboard quick-lock and authorization

**Review date:** 2026-11-13  
**Scope:** Owner Dashboard PIN quick-lock storage and verification, sensitive API authorization, and restaurant tenant checks.

### What the quick-lock protects

- The quick-lock PIN hash is kept in browser `localStorage` as `adminPinHash`, computed client-side using SHA-256. Its use is local UI confirmation only: the UI checks it before changing the quick-lock PIN and before disabling the UI's local 2FA setting. The `verifyPIN` helper has no callers.
- Local flags such as `is2FAEnabled` and `2FAVerified`, as well as `adminPinHash`, can be changed or removed by a user with browser access or developer tools. Refreshing does not make these values a secure boundary. The quick-lock must not be used to protect server data or privileged operations.
- Sensitive dashboard API requests use bearer tokens. Standard restaurant routes enforce `admin` or an `owner` token scoped to the restaurant; staff/operational endpoints apply their respective authenticated role and tenant checks. A direct API request is not authorized by the quick-lock and must present an independently valid token.
- The Owner Dashboard quick-lock PIN remains distinct from staff PIN authentication. The quick-lock and local 2FA UI are not genuine server-enforced MFA.

### Security issue found and fix

- `/api/owner-change-password` and `/api/owner-change-pin` previously accepted any authenticated token whose `sub` matched the supplied restaurant ID, without requiring the token role to be `owner` or `admin`. A staff account whose identifier collided with a restaurant ID could therefore pass this check.
- Both endpoints now accept only an admin token or an owner token with an exact restaurant-ID match. Missing authentication returns 401; authenticated but unauthorized roles/tenants return 403. The owner experience remains unchanged.
- Added an integration regression that logs in a staff member whose ID equals the restaurant ID and confirms both credential-change APIs deny access without changing stored owner credentials. The test also confirms another restaurant's owner is rejected and the correct owner can still update the PIN/password.
- No quick-lock value is sent to the server or treated as an API credential. No actual PIN, authentication token, or secret is logged by these changes.

### Changed files

- `server/routes/restaurants.js`
- `tests/integration/api.test.js`
- `PHASE-1-AUDIT.md`

### Tests and verification

- Focused API integration suite: **31 passed, 0 failed**.
- Full `npm test`: **55 passed, 0 failed, 1 skipped**. The optional MongoDB integration test was skipped because a dedicated non-production test URI was not configured.
- `npm run build`: passed; Vite reports the existing main bundle size warning (about 3.2 MB, above its 500 kB advisory threshold).
- Targeted ESLint on `server/routes/restaurants.js` and `tests/integration/api.test.js`: passed.
- No production database, data, credentials, `.env` file, deployment setting, or production endpoint was accessed.

### Remaining risks

- The quick-lock remains a four-digit, client-side convenience control and can be reset or bypassed by manipulating browser storage. This is acceptable only as a UX prompt, not as a security factor.
- The dashboard's local 2FA state/code flow is also browser-side and is not server-enforced MFA. Do not represent it as protection for account login or API actions.
- The API continues to rely on valid owner/admin bearer tokens. Keep token secrets protected, configure production authorization correctly, and use staging—not production credentials—to verify direct API authorization and token expiration.
- Browser users with an active owner bearer token can call owner-authorized APIs directly regardless of quick-lock state; this is expected because authorization is enforced by the token and server-side tenant checks rather than local UI controls.

## Cross-device and shared-data follow-up

This follow-up reflects the current implementation and supersedes earlier baseline statements above that waiter/kitchen staff cannot authenticate, that table QR links are not validated, or that the QR print page still has the reported runtime error.

### Findings

- Frontend API requests use `VITE_API_URL` when configured. Otherwise development uses same-origin requests (Vite proxies `/api` to the backend), while a production build defaults to `https://menunova.onrender.com`. Devices share data only when they use a build/configuration pointing to the same reachable backend.
- `server/db.js` uses the local JSON adapter in tests and MongoDB outside test mode. This audit did not connect to Atlas. The full suite's optional MongoDB test was skipped because a separate non-production test database was not configured; therefore Atlas connectivity, Mongo query behavior, and production persistence remain unverified.
- Owner menu writes are sent to `POST /api/menu/:restaurantId`; customer menu reads fetch `GET /api/menu/:restaurantId` on load. The API sets `Cache-Control: no-store`. Customers must refresh/reopen the page to see a later menu change; menu pages do not poll or use push updates.
- Customer orders are written through the API and persisted in `orders_new`. Owner, waiter, and kitchen views read that API. The owner polls every 10 seconds, waiter every 2 seconds, kitchen every 3 seconds, and a customer order-status page every 5 seconds. These are polling updates, not real-time push.
- Customer-menu QR links are constructed from the current browser origin or `VITE_APP_URL`, and include the restaurant ID and stable table ID. The menu API resolves that table within the specified restaurant before returning it. Opening the app on `localhost` can consequently produce a loopback-only QR URL; a configured public app URL or a reachable LAN address is required for another device. No physical phone scan or external accessibility test was performed.
- `QRPrintPage.jsx` generates the staff attendance QR, while customer table/menu QR codes are generated in the owner dashboard. Automated QR-print rendering tests pass, but neither printed QR was scanned on a physical device.
- Waiter and kitchen dashboards have server-authenticated staff routes and load orders through the API. Waiter visibility is scoped to assigned tables; the dashboard also retains local-storage branches for local UI/fallback behavior. Those local records alone are not shared across devices.
- Restaurant isolation is enforced on authenticated order and menu writes. Public restaurant menus and customer order-status reads are intentionally unauthenticated; a public order-status read is scoped by restaurant ID plus order ID, so exposure of an order link/ID can reveal the limited status/order details returned by that endpoint.

### Regression coverage and results

- Added an isolated API integration test that updates a menu as restaurant A's owner and reads it as a separate client, places a customer order, verifies owner/waiter/kitchen order visibility, advances its status as kitchen staff, and verifies that the owner and customer status endpoint see the update.
- The same test verifies restaurant B cannot list restaurant A's orders, update A's order, read A's order through B's restaurant ID, or write A's menu.
- Focused shared-data integration test: **1 passed, 0 failed**.
- Full `npm test`: **56 passed, 0 failed, 1 skipped**. The skipped test is the optional real-MongoDB integration test.
- `npm run build`: passed. Vite reports the existing main JavaScript chunk is about 3.2 MB, above its 500 kB advisory threshold.
- Targeted ESLint on `tests/integration/api.test.js`: passed. Project-wide ESLint was not rerun for this audit.
- Tests use the isolated local JSON test adapter; they do not prove Atlas persistence or physical-device accessibility. No production data, production credentials, deployment settings, or `.env` contents were accessed.

### Readiness status

- **Verified locally:** Shared API menu read/write behavior, customer order persistence across API clients, waiter/kitchen/owner order visibility, status propagation to a customer status read, table-to-restaurant validation, tenant-scoped API behavior, API no-store headers, QR URL construction source, and QR print rendering tests.
- **Partially verified:** Cross-device freshness. API clients read shared records and dashboards poll, but open customer menus require refresh and physical devices were not used.
- **Unverified:** MongoDB Atlas connection and collection behavior with a separate test database; deployed frontend/backend configuration consistency; DNS/TLS/reachability from phones; camera scanning/printed QR behavior on different phone models; and real-device responsive behavior.

### Manual two-phone/one-laptop verification

Use a staging deployment and a dedicated non-production database only; do not use production credentials or data.

1. Configure the staging frontend with its public `VITE_APP_URL` and the single staging API URL. Open the owner dashboard on the laptop, sign in, create a table, publish a menu item, and generate/print that table's customer QR.
2. Scan that QR with Phone 1. Confirm the decoded URL uses the public staging hostname (not `localhost`, `127.0.0.1`, or a host-only address), and confirm the restaurant name, table number, and published menu item.
3. Place a test order on Phone 1. Confirm it appears on the laptop owner dashboard and the logged-in staff dashboard; the dashboard views refresh by polling, so allow up to their documented intervals or use Refresh.
4. On Phone 2, sign in through `/staff-login/:restaurantId` as a waiter assigned to the test table. Confirm the order is visible, then sign out and sign in as kitchen staff. Advance the order through its permitted preparation statuses.
5. Confirm the laptop owner view and Phone 1 customer status display show the status change. Allow up to 10 seconds for the owner, 3 seconds for kitchen, and 5 seconds for customer status polling. Refresh Phone 1's menu after publishing any subsequent menu change.
6. Sign into a separate staging restaurant on the laptop and verify its owner APIs cannot list or change the first restaurant's orders/tables/menu. Public customer menus remain public by design.
7. Repeat scanning and printing on a second phone model/network if that level of QR compatibility is required; record the device, browser, decoded URL, and result.

**Files changed for this follow-up:** `tests/integration/api.test.js`, `PHASE-1-AUDIT.md`.

## Customer menu synchronization follow-up

### Changes implemented

- Customer menus now re-fetch restaurant/menu/table data every 30 seconds without reloading the page. A customer returning to a visible tab also triggers a refresh; hidden tabs do not poll.
- Refresh requests do not overlap. Cleanup clears the timer, removes the visibility listener, and aborts an in-flight fetch when the customer leaves or the restaurant/table route changes.
- Initial load failures continue to show the existing unavailable state. A later refresh failure keeps the last successful menu and shows a non-blocking status notice instead of replacing the menu.
- Menu refresh updates food, restaurant, and table data without resetting cart quantities, search, category, recommendation, order, or feedback state. Cart item snapshots keep a removed dish represented in the cart; placing the order is paused until the customer removes unavailable dishes.
- No WebSocket or other real-time infrastructure was added.

### Changed files and tests

- `src/lib/menuPolling.js` — visibility-aware polling and cart snapshot lookup.
- `src/pages/CustomerMenu.jsx` — periodic refresh, stale-menu error handling, and cart preservation.
- `tests/unit/menuPolling.test.js` — refresh scheduling, overlap prevention, hidden-tab pause, return-to-tab refresh, cleanup, and retained cart items after a menu removal.
- `PHASE-1-AUDIT.md` — this implementation and verification note.

- Focused polling tests: **2 passed, 0 failed**.
- Full `npm test`: **58 passed, 0 failed, 1 skipped**. The optional MongoDB integration test remains skipped because no dedicated non-production test database was configured.
- Targeted ESLint on all changed JavaScript/JSX files: **passed**.
- `npm run build`: **passed**. Vite reports the existing main chunk-size advisory (~3.2 MB, above 500 kB).
- The shared browser tab was pointed at a local fixture whose API returned 502, so it could not verify a successful end-to-end menu refresh. No production services or data were accessed.
