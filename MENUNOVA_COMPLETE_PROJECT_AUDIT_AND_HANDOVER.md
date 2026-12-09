# MenuNova Complete Project Audit and Developer Handover

**Audit date:** 2026-12-04  
**Scope:** Read-only inspection of the current workspace, implementation tracing, dependency audit, and safe local checks.  
**Overall assessment:** **Not verified as production-ready.** The repository contains substantial working application code and meaningful API regression tests, but several user-facing paths are incomplete or broken, tenant/data lifecycle controls need remediation, dependency advisories remain open, and no live deployment or MongoDB Atlas instance was verified.

## 1. Executive Summary

MenuNova is a React/Vite restaurant operations application backed by an Express API and a MongoDB adapter. It includes public restaurant registration, owner/admin/staff authentication, public digital menus, table ordering, menu and table management, staff workflows, basic analytics, feedback, and QR tooling.

The strongest evidence is in the backend integration tests, which exercise registration, login, owner/admin roles, menu pricing and availability validation, table isolation, order idempotency, staff PIN migration, rate limiting, and reset-token flows. These tests run against a temporary local JSON adapter, not Atlas. The production build succeeds, but project-wide ESLint fails. No browser end-to-end suite, real MongoDB test connection, deployed endpoint, physical QR scan, email delivery, or production configuration was verified.

**Highest-priority findings:**

- Full `npm audit` reports **13 advisories: 1 critical, 5 high, 5 moderate, 2 low**. `cross-spawn@7.0.6` is the critical advisory; high advisories also affect `body-parser`, `Vite`, React Router, `node-fetch`, and `zod`. No dependency changes were made.
- `DELETE /api/reviews/:restaurantId/:reviewId` finds a review within the requested tenant, then deletes by review ID alone. Because public review creation accepts a caller-supplied ID and Mongo has no unique review-ID constraint, duplicate IDs across restaurants can cause cross-tenant deletion.
- Deleting a restaurant removes only the restaurant document. Related orders, attendance photos, staff, menus, reviews, and other collections are not deleted or tombstoned. Existing stateless owner tokens can continue to access some retained tenant data until token expiry.
- Restaurant `status` is displayed and filterable in the admin UI but cannot be changed through the update API, and login/menu/order paths do not reject an inactive restaurant.
- A valid waiter staff token cannot load the waiter dashboard's current API bundle: waiter calls are owner/admin-only, and the dashboard also requests the manager-only staff list. `loadBackendData()` treats these denials as access failure. The UI's waiter API integration is therefore broken for the intended staff role.
- Kitchen status transitions do not agree between the backend and the Kitchen Dashboard for the default `waiter` service mode. The UI posts `ready_for_collection`; the API expects `ready` for kitchen staff in waiter mode.
- Multiple attendance screens restrict PIN input to four digits, while staff provisioning requires 6-12 digit PINs (or supports longer credentials). The face-recognition/eye-detection routes use random simulation, not biometric matching; the `/attendance/eye` route renders a component without required props.
- Table QR generation is inconsistent: one visible table-card path uses stable table IDs, while other generate/download/print paths encode table numbers. Some QR downloads use a third-party QR service.
- Analytics include fabricated/placeholder metrics: customer counters are set to zero, finance values are estimates from configurable rates, and the main dashboard does not calculate a reliable monthly revenue total.

**Developer-shareable summary:** The core API-backed registration, menu, guest-order, and staff authentication primitives exist, but the platform is not ready for public launch. First close the critical/high dependency advisories, correct cross-tenant review deletion and account lifecycle behavior, then repair waiter/kitchen and attendance/QR contracts. Verify all of this with isolated MongoDB tests and browser E2E tests before enabling production restaurants.

## 2. Product Overview

The product is intended to let restaurant owners manage a digital menu and operations, let guests order through a restaurant/table QR link, and let staff manage waiter or kitchen workflows. An admin can sign in to a platform directory, provision the initial admin account through a script, and manage some restaurant records.

Observed service modes are `waiter` and `self_service`. Registration defaults new restaurants to `waiter`. A payment-method and commission foundation now records cash/online-method payment states, staff confirmation, and 5.5% commission accrual after confirmation; no live payment gateway, Chapa verification/webhook, CBE/Telebirr provider verification, or settlement integration is configured. No customer account system, delivery dispatch, verified delivery tracking, marketplace search, or real-time rider tracking was found. The homepage contains static marketing claims and sample dishes that do not represent live platform data.

## 3. Current Architecture

```text
Browser (React SPA)
  -> Vite development proxy or deployed frontend
  -> Express JSON API
  -> MongoDB Atlas adapter (all non-test environments)
  -> Local JSON adapter only when NODE_ENV=test
```

- Frontend entry: `src/main.jsx`; routes: `src/App.jsx`.
- API entry: `server/index.js`; imports do not listen, direct execution connects to the database and starts the server.
- Database selection: `server/db.js`; `NODE_ENV=test` selects `server/localDb.js`, all other modes select `server/mongoDb.js`.
- Mongo connection: `server/mongoConnection.js`; requires `MONGODB_URI`, pings the database, and creates a unique partial restaurant-email index plus a TTL index for rate-limit documents.
- Auth/security: `server/security.js`; custom HMAC-SHA256 bearer tokens, bcrypt password comparison, role/restaurant middleware, CORS allowlist, rate limits, response error cleanup, and a small set of security headers.
- Staff role policy: `server/staffAuth.js`; roles normalize to `waiter`, `kitchen`, or `manager` and are checked against tenant, active status, auth version, and staff role on the shared helper path.
- Current database is MongoDB. `supabase/schema.sql` and `supabase/migrations/` are retained legacy/reference artifacts and are not the runtime database.
- There are no Mongoose models or Mongo schema validators. Collections and row shapes are implicit in the adapter and route code.
- The workspace has no Git metadata (`git status` could not run), so there is no repository history or clean baseline for this audit.

## 4. Technology Stack

| Area | Observed technology |
| --- | --- |
| Runtime | Node.js; README requires 22.12+, audit environment ran Node 24.18.0 / npm 11.16.0 |
| Frontend | React 19.2.8, React Router 7.18.2, Vite 8.2.0, Framer Motion, Recharts, Lucide, Bootstrap Icons |
| Backend | Express 5.2.1, bcrypt 6.0.0, MongoDB Node driver 7.8.0 |
| QR / camera | `qrcode.react`, `jsqr`, `face-api.js` dependency and public face-model assets |
| Email | Brevo HTTP API in `server/mail.js` |
| Tests | Node built-in `node:test` runner; no React Testing Library, Playwright, or Cypress dependency in `package.json` |
| Frontend deployment config | `vercel.json` static Vite build and SPA fallback |
| Backend hosting | Hosted API URL fallback points to Render; no Render service manifest found |

## 5. Project Folder Structure

- Root configuration/docs: `package.json`, `package-lock.json`, `vite.config.js`, `eslint.config.js`, `vercel.json`, `README.md`, `PHASE-1-AUDIT.md`, `index.html`.
- `src/App.jsx`, `src/main.jsx`: SPA route table and providers.
- `src/pages/`: homepage, owner/admin views, customer menu, registration/login/reset flows, waiter/kitchen, menu/QR, attendance/staff pages.
- `src/components/`: staff route guard, attendance scanner and shared UI. `Navbar.jsx`, `Features.jsx`, and `Footer.jsx` are empty; homepage content is embedded in `src/pages/Home.jsx`.
- `src/context/`: language and notifications.
- `src/lib/`: API config and customer-menu polling/cart helpers.
- `src/styles/`: dashboard/login/navbar/register styles; several large pages use inline styles instead.
- `server/routes/`: `auth.js`, `restaurants.js`, `menu.js`, `orders.js`, `reviews.js`, `operations.js`.
- `server/`: Express app, security, database adapters, Mongo connection, mail, staff authorization/audit helpers.
- `supabase/`: legacy PostgreSQL schema/migration, not used by current runtime.
- `tests/unit/`, `tests/integration/`: focused adapter/API/security tests.
- `scripts/provision-admin.js`: interactive first-admin provisioning against MongoDB.
- `public/`: service worker, manifest, models, sounds, static assets.
- `data/` and `staff-store.json`: local data artifacts were not opened or modified. `.env` exists but was not opened; no secret values are included in this report.

## 6. Complete Feature Inventory

Status labels describe the inspected implementation, not marketing intent. No full product workflow is classified as completed and verified in a real deployment.

### A. Public Homepage — PARTIALLY IMPLEMENTED

- **Purpose:** Explain MenuNova and route guests/restaurant owners into product workflows.
- **Files:** `src/pages/Home.jsx`, `src/pages/Home.css`; empty component placeholders at `src/components/Navbar.jsx`, `src/components/Features.jsx`, `src/components/Footer.jsx` are not used by the page.
- **Backend/database:** None; homepage content is static.
- **Tests:** No homepage/component/browser test. Build only.
- **Works:** Brand, animated hero, section-anchor navigation, responsive mobile menu, registration CTAs, motion effects, sample feature/testimonial sections.
- **Incomplete/broken:** No owner/admin login link in homepage navigation. Several footer URLs are `#`. Dish cards, testimonials, ticket counter, user/kitchen/city counts, prep-time, delivery, refund, and health-check claims are static or unverified. These claims are not connected to backend data.
- **Finish:** Replace unsupported claims with verified content; add real login/help/privacy links; validate mobile layouts and reduced-motion behavior in browsers.

### B. Restaurant Registration — IMPLEMENTED BUT NOT VERIFIED

- **Purpose:** Create a restaurant and issue its owner session.
- **Files:** `src/pages/Register.jsx`, `server/routes/restaurants.js`, `server/security.js`, `server/mongoDb.js`.
- **Backend/database:** `POST /api/restaurants` hashes passwords with bcrypt and inserts into Mongo outside tests. Duplicate email is checked case-insensitively and protected by a unique partial `restaurants.email_normalized` index.
- **Tests:** API integration tests cover successful registration, required-field validation, duplicate email, and no password leakage, using the temporary local JSON adapter.
- **Works:** Required name/owner/email/password validation; optional phone/address; service-mode selection; API-created restaurant and owner token; local browser session/cache initialization.
- **Incomplete/broken:** Password minimum is six characters; no email verification. Atlas insertion/index behavior and deployed email uniqueness were not tested. UI stores a local restaurant copy and initializes multiple localStorage arrays, which can diverge from server state.
- **Finish:** Test Atlas with an isolated test database; define stronger password policy and email-verification decision; use server truth as the source of state.

### C. Manager / Owner / Admin Authentication — REQUIRES SECURITY REVIEW

- **Purpose:** Authenticate restaurant owners, platform admins, and staff with role-specific access.
- **Files:** `src/pages/OwnerLogin.jsx`, `src/pages/AdminLogin.jsx`, `src/pages/StaffLogin.jsx`, `src/components/StaffRoute.jsx`, `src/lib/config.js`, `server/security.js`, `server/routes/restaurants.js`, `server/routes/auth.js`, `server/routes/operations.js`, `server/staffAuth.js`, `scripts/provision-admin.js`.
- **Backend/database:** Owner/admin passwords are bcrypt-checked; staff PIN/password credentials use bcrypt for current credentials and a login-time legacy PIN migration. Custom signed tokens use HMAC-SHA256; owner/admin expiry is 12 hours and staff expiry is 8 hours. Production startup rejects missing, short, padded, or placeholder `AUTH_SECRET` values.
- **Tests:** Token signing, expiry, tampering, production secret validation, login, reset, staff PIN migration, and role-scoped order behavior are covered in unit/integration tests against local data.
- **Works:** Separate `admin`, `owner`, and `staff` roles; staff role-to-dashboard routing; server checks for many privileged routes; staff auth version is checked by `authorizeRestaurantRole`.
- **Incomplete/broken:** Tokens are stored in sessionStorage/localStorage-accessible JavaScript state, not HttpOnly cookies. Stateless owner/admin tokens cannot be revoked immediately after logout/password reset. Password minimums differ (six-character API reset/change vs 12-character first-admin provisioning). Some attendance routes bypass the shared staff auth-version check. No MFA or email verification was found.
- **Finish:** Add explicit token revocation/versioning for owner/admin; consistently enforce staff auth version on all endpoints; agree password rules; test logout, reset, status changes, session revocation, and hostile browser origins.

### D. Restaurant Manager Dashboard — PARTIALLY IMPLEMENTED

- **Purpose:** Operate restaurant menu, orders, tables, staff, attendance, analytics, settings, and service mode.
- **Files:** `src/pages/OwnerDashboard.jsx`, `src/styles/dashboard.css`, `src/context/NotificationContext.jsx`, `src/lib/config.js`.
- **Backend/database:** Loads API data for restaurant, menu, orders, tables, staff, attendance, payroll, kitchen, inventory, campaigns, and reviews. Writes some changes to API and keeps localStorage copies/fallbacks.
- **Tests:** API tests verify some corresponding backend contracts; no React dashboard workflow/browser tests.
- **Works:** Navigation and pages exist; service mode is saved through the restaurant API; menu/table/staff/order/review/attendance/payroll operations have backend connections in portions of the UI.
- **Incomplete/broken:** Large component contains overlapping legacy and newer flows, partial localStorage behavior, immediate loading-state reset before asynchronous loaders finish, local-only backup/business settings and other features. Some tabs calculate placeholder metrics or use client-side estimates. Admin-only reset-request UI is rendered in owner dashboard context and will not work with an owner token.
- **Finish:** Separate views/hooks by workflow, inventory every local-only mutation, make API responses authoritative, and add route-level tests for each enabled tab.

### E. Digital Menu Management — IMPLEMENTED BUT NOT VERIFIED

- **Purpose:** Create/update/delete menu items and publish a public restaurant menu.
- **Files:** `src/pages/MenuGenerator.jsx`, `src/pages/OwnerDashboard.jsx`, `src/pages/CustomerMenu.jsx`, `server/routes/menu.js`, `server/routes/orders.js`.
- **Backend/database:** `GET/POST /api/menu/:restaurantId`; menu stored as a `menus` document with `restaurant_id`, `foods`, and `updated_at`. Server order normalization reads the menu and calculates prices from saved items.
- **Tests:** Menu writes/access, order price normalization, unavailable items, and menu polling/cart snapshots have coverage on the test adapter.
- **Works:** Add/edit/delete, name, category, price, description, image, recommended/modifier fields in parts of the UI; customer category/search and live menu refresh.
- **Incomplete/broken:** No ingredient/allergen model or editor. No availability editor; customer list does not hide unavailable items even though order submission rejects them. Image uploads are base64 data URLs with no object storage, server-side MIME verification, resize, or robust per-file limit; API JSON is capped at 2 MB. `MenuGenerator` writes local cache before remote confirmation.
- **Finish:** Define menu-item schema and availability UX; add allergen/ingredient fields; build secure media storage and limits; add end-to-end edit/publish/customer tests.

### F. QR Code System — PARTIALLY IMPLEMENTED

- **Purpose:** Generate shareable restaurant, table, owner, kitchen, waiter, and attendance QR codes.
- **Files:** `src/pages/OwnerQrGenerator.jsx`, `src/pages/OwnerDashboard.jsx`, `src/pages/MenuGenerator.jsx`, `src/pages/QRPrintPage.jsx`, `src/pages/RealAttendanceQR.jsx`, `src/components/AttendanceScanner.jsx`, `src/lib/config.js`, `server/routes/menu.js`, `server/routes/reviews.js` (table APIs).
- **Backend/database:** Menu QR resolves through public menu routes; table links are checked against restaurant tables. QR image generation is client-side in many paths.
- **Tests:** `tests/unit/qrPrint.test.js` checks QRPrintPage source wiring and local canvas printing; table/menu endpoint tests cover scoped table IDs. No physical phone/print test.
- **Works:** Restaurant menu QR generation, owner/kitchen links, table cards using `table.id`, download and print in some flows; server supports stable table IDs and legacy table numbers.
- **Incomplete/broken:** Other table QR flows still call `publicMenuUrl(restaurantId, tableNumber)`, so generated links are inconsistent and legacy number links can fail after table-number changes or become ambiguous. `downloadTableQR` and batch table printing use `api.qrserver.com`, transmitting the public menu URL to a third party. Attendance has multiple conflicting flows: the QR print page targets `/attendance/scan?data=...`, while the owner dashboard uses `/attendance/checkin/:restaurantId`; the former scanner does not auto-process the QR query and has a test-only simulate button. Physical scans and HTTPS destinations are unverified.
- **Finish:** Use stable table IDs in every generation/export path; remove or formally approve the external QR service; consolidate attendance QR routes; test Android/iOS cameras, print output, deleted tables, changed numbers, and staging URLs.

### G. Customer Interface — IMPLEMENTED BUT NOT VERIFIED

- **Purpose:** Display restaurant menu and allow search, categories, food details, and ordering.
- **Files:** `src/pages/CustomerMenu.jsx`, `src/lib/menuPolling.js`, `src/lib/config.js`, `server/routes/menu.js`.
- **Backend/database:** Public menu fetch is tenant-specific and polls every 30 seconds; server optionally validates table ID and returns restaurant/table data.
- **Tests:** Polling visibility/overlap cleanup and cart snapshots have unit coverage; API validates menu/table reads. No browser/mobile E2E.
- **Works:** Restaurant branding and images, categories, search, details, prices, recommendations, cart, responsive breakpoint rules, refresh-error state, active-order status polling.
- **Incomplete/broken:** No customer account/history, dietary/allergen information, or food availability indicator. Customers can see an unavailable item and only discover the problem from cart/order validation. Payment selection and pending-ledger capture exist, but no online provider verification or money movement is integrated. Image hosting remains embedded-data based.
- **Finish:** Add availability and dietary display; test data-loading and offline states on mobile; design a customer/order identity model if history or payment is required.

### H. Cart and Ordering — IMPLEMENTED BUT NOT VERIFIED

- **Purpose:** Build a cart, calculate totals, submit a guest order, and confirm/track it.
- **Files:** `src/pages/CustomerMenu.jsx`, `src/lib/menuPolling.js`, `server/routes/orders.js`, `server/mongoDb.js`.
- **Backend/database:** `POST /api/order` validates restaurant, menu item identifiers, quantity, availability, and table; server-calculates subtotal/total; new guest orders are `pending`; optional idempotency/session headers prevent duplicate submissions. Mongo `_id` is used for idempotent storage arbitration.
- **Tests:** Order price/menu/table/availability tests, idempotency replay/conflict tests, and order tenant isolation tests pass on the temporary adapter. Optional Mongo concurrency test was skipped.
- **Works:** Add/remove/quantity, subtotal display, unavailable-cart removal, order submission, confirmation message, local active-order ID, public status polling.
- **Incomplete/broken:** No payment capture or online provider verification, customer identity/contact collection, tax/fees, delivery flow, or durable customer order history. Chapa, CBE, Telebirr, and bank transfer entries remain pending until an explicitly authorized server-side/manual verification process completes. Public `GET /api/order/:restaurantId/:orderId` returns a limited order and payment-status view without bearer/session proof; the random ID is the only effective access barrier. Internal owner order creation route accepts raw order data and does not use customer-menu normalization.
- **Finish:** Configure provider credentials and implement Chapa server verification/webhooks and provider-specific refund handling before accepting online payments; define provider verification for CBE/Telebirr; protect status lookup with an unguessable short-lived tracking capability; test Mongo idempotency and concurrent commission persistence.

### I. Order Management — BROKEN (WAITER PATH); PARTIALLY IMPLEMENTED (KITCHEN/OWNER)

- **Purpose:** Receive orders, assign/prepare/advance status, and synchronize status back to guests.
- **Files:** `src/pages/OwnerDashboard.jsx`, `src/pages/WaiterDashboard.jsx`, `src/pages/KitchenDashboard.jsx`, `src/pages/WaiterReports.jsx`, `server/routes/orders.js`, `server/routes/reviews.js`, `server/staffAuth.js`.
- **Backend/database:** Role-aware order list and PUT status API; tenant-scoped filters; waiter table assignments; kitchen/waiter status transitions; public order tracking endpoint.
- **Tests:** Role/tenant order access and self-service state workflow have API tests. Waiter-call role access and default waiter-mode kitchen transition path are not tested.
- **Works:** Owner order list/status, kitchen list/status API, self-service transitions, waiter-specific order filtering and assignments in server code, customer polling.
- **Broken:** Waiter Dashboard requests waiter calls via an owner/admin-only route and staff via a manager-only route. Its `Promise.all` marks access denied/offline when those fail for a waiter token. WaiterReports calls the owner/admin-only waiter-call route without auth and uses localStorage for reports/incidents. Kitchen UI always sends self-service `ready_for_collection`; in default `waiter` mode the server expects `ready` after `preparing`, so the transition fails.
- **Finish:** Publish role-correct waiter/call APIs, use `/api/staff/:id/session` for the logged-in staff identity, unify status enums and transition tables, and add waiter/kitchen end-to-end role tests.

### J. Analytics — PARTIALLY IMPLEMENTED

- **Purpose:** Show revenue, volume, popular items/categories, busy hours/tables, customers, and feedback.
- **Files:** `src/pages/OwnerDashboard.jsx`, `src/pages/WaiterReports.jsx`, `server/routes/orders.js`, `server/routes/reviews.js`.
- **Backend/database:** Most metrics are calculated in the browser from downloaded orders/reviews; revenue reports use local order fallback. No analytics aggregation API or customer collection.
- **Tests:** No direct analytics calculation tests.
- **Works:** Today/week totals, order counts, item/category ranking, busiest-hour estimate, table status count, date-range revenue export, average rating from fetched reviews.
- **Incomplete/broken:** `customers`, `uniqueCustomers`, growth, and sold-item figures are set to zero; dashboard state includes month revenue but main computation does not calculate it. Profit/tax/expense/refund values are percentages/default estimates, not ledger values. Day boundaries mix UTC ISO dates and local hours; canceled/refunded orders are not clearly excluded from revenue; most popular items/categories aggregate all order history while daily chart is limited to a week.
- **Finish:** Define metric semantics and timezone, test calculations with representative fixtures, distinguish gross/net/refunds, use server-side tenant-scoped aggregation at scale, and remove placeholders until real customer data exists.

### K. Feedback and Ratings — REQUIRES SECURITY REVIEW

- **Purpose:** Accept guest ratings/comments and let restaurant managers review/delete them.
- **Files:** `src/pages/CustomerMenu.jsx`, `src/pages/OwnerDashboard.jsx`, `server/routes/reviews.js`.
- **Backend/database:** Public `POST /api/reviews` stores rating/comment and optional caller-supplied order ID; manager UI queries with `restaurantId`; Mongo collection is `reviews`.
- **Tests:** Public review creation/listing is tested; tenant scoping for duplicate caller-supplied review IDs is not.
- **Works:** 1-5 rating validation, message truncation, per-IP rate limit, restaurant existence check, manager-side average calculation.
- **Risk/incomplete:** `GET /api/reviews` without `restaurantId` returns all restaurants' reviews. Review creation does not verify that `orderId` belongs to the restaurant or exists, so anonymous ratings can be fabricated. Caller-supplied review IDs are allowed; delete checks tenant first but then deletes by `id` without tenant filter, allowing a duplicate ID to affect another tenant.
- **Finish:** Require/always enforce tenant filters, generate server IDs, delete with both ID and tenant in the storage filter, optionally verify order completion, and add duplicate-ID cross-tenant tests.

### L. Administrator Dashboard — PARTIALLY IMPLEMENTED

- **Purpose:** Admin sign-in, view/manage restaurants, platform statistics, and activate/suspend accounts.
- **Files:** `src/pages/AdminLogin.jsx`, `src/pages/Admin.jsx`, `server/routes/auth.js`, `server/routes/restaurants.js`, `server/routes/reviews.js`, `scripts/provision-admin.js`.
- **Backend/database:** Admin login/reset use Mongo-backed accounts; admin can list/delete restaurants and change premium flag through API. Admin is a separate token role.
- **Tests:** Admin login, token, reset, premium-authorization, and API role tests exist on temporary data.
- **Works:** Directory search/status filter, basic counts, restaurant deletion, account registration link, reset workflow, one-time initial-admin provisioner.
- **Incomplete/broken:** No platform-level order/revenue statistics. Status is read/filter-only: `updateRestaurant` ignores `status`, admin UI has no activate/suspend action, and owner login/API access does not reject inactive restaurants. The admin page's initial client-side marker is not a security boundary; API authorization remains the control.
- **Finish:** Add server-controlled account lifecycle states and UI, invalidate active sessions, ensure all restaurant routes enforce state, and test suspension/deletion across all APIs.

### M. Security — REQUIRES SECURITY REVIEW

- **Purpose:** Protect platform identity, tenant records, user input, API operations, and deployment secrets.
- **Files:** `server/security.js`, `server/staffAuth.js`, `server/routes/*.js`, `server/index.js`, `server/mongoConnection.js`, `.env.example`, `src/lib/config.js`, `public/service-worker.js`, `package-lock.json`.
- **Implemented:** Production secret validation, bcrypt passwords/current staff credentials, reset-token hashing/expiry/use checks, shared Mongo-backed rate limits, 2 MB JSON body cap, CORS allowlist, X-Content-Type-Options, X-Frame-Options, Referrer-Policy, Cache-Control no-store, server error sanitization, role/tenant checks on many routes.
- **Not verified:** Production secret/configuration, Atlas access, TLS termination, live CORS, email provider, backups, logs/monitoring, or third-party scans.
- **Open risks:** See Section 10. A dependency advisory is not by itself proof of a reachable exploit path; each advisory still requires a patched version and regression review.

### Additional Restaurant Operations — PARTIALLY IMPLEMENTED

- **Staff management/payroll:** `src/pages/StaffManagement.jsx`, `src/pages/OwnerDashboard.jsx`, `server/routes/operations.js`; staff CRUD, status, role, assigned tables, audit and payroll API exist. Staff credentials are hashed on creation/update; historical PINs migrate at login. Payroll entries persist with deterministic tenant/employee/month IDs. Atlas, photo retention, role UI, and end-to-end workflows are unverified.
- **Attendance:** `AttendanceCheckin.jsx`, `AttendanceLogin.jsx`, `StaffCheckin.jsx`, `AttendanceReview.jsx`, `RealAttendanceQR.jsx`, `components/AttendanceScanner.jsx`, `pages/AttendancePage.jsx`, `server/routes/operations.js`. Authenticated server attendance exists, with server timestamps and photo storage. `AttendanceCheckin.jsx` and `StaffCheckin.jsx` truncate input to four digits, conflicting with 6-12 digit staff PIN provisioning. `components/AttendanceScanner.jsx` randomly selects a public staff member and creates random confidence; `/attendance/scan` does not automatically invoke its QR handler. `pages/AttendancePage.jsx` uses localStorage and is mounted without required props at `/attendance/eye`. `eyeDetectionService.js` is empty. Real biometric matching is **NOT IMPLEMENTED**.
- **Kitchen, inventory, campaigns:** generic list/create/delete APIs exist in `server/routes/reviews.js` and browser tabs in `OwnerDashboard.jsx`. Persistence is present in portions, but these are not verified as complete business workflows; no dedicated schemas/validation/migrations were found.
- **Notifications/PWA:** `src/context/NotificationContext.jsx`, `src/utils/waiterEvents.js`, `public/service-worker.js`, `public/manifest.json`. In-app/browser notifications and local sounds exist. Service worker declares push handlers, but no server push-subscription/notification delivery API was found; do not treat web push as operational.

## 7. Implemented and Verified Behaviors

The following narrow behaviors have automated evidence, all against local temporary test data unless noted:

- Production `AUTH_SECRET` validation, token signature/tamper/expiry checks, password hash checks: `tests/unit/security.test.js`.
- Registration, duplicate-email handling, public/owner/admin access, reset flow, origin rejection, body-size rejection: `tests/integration/api.test.js`.
- Server-side menu pricing, unavailable menu item/table rejection, idempotent guest order retries, and tenant-scoped order updates: `tests/integration/api.test.js`.
- Staff role-scoped order reads/status transitions, assigned waiter tables, PIN migration, and rate limiting: `tests/integration/api.test.js`, `tests/integration/rateLimit.test.js`.
- Mongo filter conversion behavior: `tests/unit/mongoDb.test.js`; this is adapter-unit coverage, not a live Mongo test.
- Menu polling and preservation of cart snapshots when refresh removes an item: `tests/unit/menuPolling.test.js`.
- QR print source wiring and local canvas print behavior: `tests/unit/qrPrint.test.js`; not a real browser or phone scan.
- Build succeeds with Vite.

No complete workflow was verified against a deployed site, a real Atlas test cluster, real email delivery, or physical QR scanning.

## 8. Incomplete Features

- Homepage routes and claims need product truth review; login/help/privacy links are missing or placeholders.
- No live payment provider verification, capture, or settlement integration; customer account/history and delivery dispatch/tracking also remain absent.
- Menu needs allergens, ingredients, availability editing/display, robust image validation/storage, and a media retention policy.
- Restaurant account deactivation/suspension and deletion lifecycle are not implemented end-to-end.
- Waiter call/status APIs need staff-role access and UI contract alignment.
- Kitchen and waiter transition state machines need one service-mode-aware contract.
- Attendance scanner/face recognition needs an explicit product decision; random simulation must not be presented as biometric verification.
- Analytics customer fields are placeholders; finance outputs are estimates; metric definitions/time zones need design.
- Atlas indexes, schema constraints, migration/reconciliation process, backups, restore drills, and production monitoring are absent or unverified.
- Frontend route/component, responsive, accessibility, and browser behavior lack E2E coverage.

## 9. Broken Functionality

1. **Waiter dashboard API bundle:** waiter-token requests to `GET /api/waiter-calls/:restaurantId` and `GET /api/staff/:restaurantId` are rejected by current owner/admin or manager-only guards. The dashboard treats these failures as access denied/offline.
2. **Kitchen status in default waiter mode:** UI uses a self-service transition sequence; the backend expects a different `ready` status for kitchen staff in waiter mode.
3. **Attendance PIN entry:** two attendance screens cap input at four digits while staff creation requires 6-12 digit PINs. New staff credentials cannot be entered through those links.
4. **Legacy attendance route:** `/attendance/scan` uses simulated recognition and a manual “Simulate QR Scan” action; the printed query URL does not itself call the QR handler. `/attendance/eye` mounts a component with missing props and uses local-only logic.
5. **Account suspension:** restaurant `status` is inert in API access checks and cannot be changed through the current restaurant update contract.
6. **Cross-tenant review deletion:** duplicate caller-supplied review IDs can make an authorized delete affect another restaurant's matching review.
7. **Menu availability presentation:** unavailable items may still be displayed and added; backend rejection occurs later. Customer menu does not filter or label availability.
8. **QR table URL consistency:** dashboard cards use IDs, while legacy generate/download/batch print paths use table numbers.

## 10. Security Audit

Severity describes risk if the affected path is deployed/reachable. Dependency advisories are reported separately from application exploitability.

| Severity | Finding | Evidence and impact | Required response |
| --- | --- | --- | --- |
| **Critical (dependency advisory)** | `cross-spawn@7.0.6` has Windows command-injection/argument-injection advisories (GHSA-ghv9-86vm-4v8m, GHSA-m6qr-m48x-3xhh). It is in the ESLint/dev toolchain; no application route directly invokes it. | Full `npm audit` reports one critical advisory. Reachability depends on how affected spawn APIs are called with untrusted arguments; the repository scan did not establish an app request path. | Upgrade to a fixed compatible version, inspect command-spawn callers/CI inputs, and rerun Windows tests before developers run tasks against untrusted arguments/workspaces. |
| **High** | Express uses vulnerable `body-parser@2.3.0`. | `express.json({ limit: "2mb" })` runs before routes and is exposed by the API; npm audit reports compressed-body DoS advisory GHSA-27r3-jxmh-p828. | Upgrade to a patched Express/body-parser dependency and test compressed malformed/oversized requests and normal JSON routes. |
| **High** | Cross-tenant review deletion by ID only. | `POST /api/reviews` accepts a caller-provided `id`; delete finds a tenant-matching row then calls `.delete().eq("id", review.id)` without `restaurantId`. Mongo has no unique review-ID index. A duplicate ID can affect another restaurant's record. | Delete using both ID and tenant filter; server-generate IDs; regression-test duplicates in two restaurants. |
| **High** | Restaurant deletion leaves child data and does not revoke owner tokens. | `DELETE /api/restaurants/:id` deletes only `restaurants`; the 12-hour signed owner token remains valid. Some orders/attendance routes authorize by token/path and query retained rows without confirming restaurant still exists. | Design a soft-delete/retention policy, reject all requests for disabled/deleted tenants, revoke sessions, and approved cleanup of associated records. Do not bulk-delete production data without backup/approval. |
| **High (dev-server exposure)** | `vite@8.2.0` has high advisories, while `vite.config.js` binds development server to `0.0.0.0`. | Advisories include Vite dev-server issues; this is a development/build dependency, not the deployed static runtime. Network-exposed development servers increase impact. | Upgrade Vite/plugin compatibility; bind to loopback unless LAN testing is intentional; do not expose dev server publicly. |
| **High advisory; reachability review required** | `react-router@7.18.2` is in the affected range for multiple advisories. | Audit lists SSR route-manifest DoS, prototype pollution, XSS, open redirect, ReDoS, and origin-validation issues. Current app is a client-side `<Routes>` SPA and no SSR/data-router use was observed; not every advisory is necessarily reachable. | Upgrade to patched compatible React Router and test the current SPA routes, redirects, and navigation behavior. |
| **High advisory; usage review required** | `node-fetch@2.1.2` arrives transitively through `face-api.js` / TensorFlow packages. | Audit reports unsafe redirect/header forwarding and size handling. The app does not directly import `node-fetch`; actual runtime reachability was not demonstrated. | Remove unused face-recognition dependency if no longer needed, or upgrade/override safely after dependency compatibility testing. |
| **High advisory; dev transitive** | `zod@4.4.3` is below audited fixed version 4.6.6; `minimatch@10.2.6` is in the vulnerable range. | Zod memory exhaustion; minimatch glob amplification/escape advisories. These are in dev tooling dependencies in the observed tree. | Update compatible transitive versions and rerun lint/build; document unavoidable transitive exceptions if any. |
| **Medium** | Public reviews are not tenant-scoped when `restaurantId` is omitted. | `GET /api/reviews` loads all reviews and returns all if no query is supplied. Guest comments can therefore be enumerated across restaurants. | Require restaurant scope or provide a deliberately public aggregate that does not expose raw comments/identifiers. |
| **Medium** | Public order status lookup is authorized only by order ID and restaurant ID. | `GET /api/order/:restaurantId/:orderId` is public and returns table, item details, total, status, and timestamps. UUID IDs are hard to guess but provide no proof-of-possession/session binding. | Use a separate unguessable tracking token or customer-session binding; minimize returned fields and apply rate limits. |
| **Medium** | Attendance staff-token version is not consistently enforced. | Shared `authorizeRestaurantRole` checks `auth_version`; custom attendance access/read/write paths check active status/tenant but not token auth version. A credential-reset token may remain usable for attendance until expiry. | Route all attendance staff checks through shared auth-version validation; add revocation regression tests. |
| **Medium** | Weak/inconsistent password policy and no email verification. | Registration/reset/change accept six-character passwords; staff PINs remain low entropy; owner/admin bearer tokens are JavaScript-readable and stateless. | Align password policy, consider MFA/stronger staff identities, and define revocation/token rotation controls. |
| **Medium** | Unescaped user-derived data is written into print HTML. | `WaiterReports.jsx` builds table HTML from report data without escaping and inserts it with `document.write`. If untrusted staff/report fields reach those rows, opening Print can execute markup/script in the new window. | Escape all cells/title or render DOM nodes; add an XSS regression using markup-like report input. |
| **Medium** | Anonymous feedback and waiter-call abuse. | Reviews do not verify a completed order; public waiter-call table values are not validated against tenant tables. Rate limits mitigate volume but not authenticity. | Verify order/restaurant association where required; validate tables; preserve rate limiting and add abuse monitoring. |
| **Low/Medium** | Security headers are incomplete and HTTPS is host-dependent. | API sets nosniff, frame denial, referrer policy, and no-store, but no CSP/HSTS/Permissions-Policy or HTTPS redirect was observed. Vercel/Render TLS settings were not inspected. | Set platform HTTPS, HSTS, CSP and appropriate permissions headers after staging compatibility checks. |
| **Low/Medium** | API responses are mostly rate-limited per IP/path, but the limiter is fixed-window and key/IP behavior depends on `TRUST_PROXY_HOPS`. | Production uses Mongo counters and TTL index; reverse-proxy topology is not verified. | Confirm proxy-hop configuration and test shared-IP/multi-instance behavior. |

### Additional security observations

- Owner/admin passwords use bcrypt; staff current PIN/password hashes use bcrypt cost 12. Legacy plaintext PINs are accepted only for matching staff and migrated after successful login; dormant records remain until login/reset.
- Reset tokens are random, hashed at rest, expire after 30 minutes, and are one-use. Brevo delivery is mocked in automated tests; real delivery is unverified.
- Staff public list is an explicit small allowlist (`id`, name, role, status); authenticated staff list removes credential fields.
- `POST /api/menu/:restaurantId` permits owner/admin bearer auth or a restaurant password fallback and has no route-level rate limiter. Review whether this compatibility path should be removed or rate-limited.
- `public/service-worker.js` caches same-origin GET responses outside navigations. If `VITE_API_URL` is configured same-origin, exclude `/api` and authenticated content explicitly rather than relying only on HTTP cache headers.
- Staff/attendance photos and menu images are stored as database/base64 data. No retention, consent, deletion, media scanning, or object-storage policy was found.
- `.env` was not opened and no secret values are reproduced. Production secret presence/quality, CORS origin, Atlas credentials, Brevo keys, and trust-proxy settings remain unverified.

## 11. Database and API Documentation

### Database collections / logical models

The Mongo adapter stores schemaless documents in these collections (field names are inferred from route writes; no formal Mongo schema validator exists):

- `admins`: admin email and password hash.
- `restaurants`: name/contact, password/PIN hashes, service mode, status, premium flag, timestamps.
- `password_resets`: account ID, hashed token, expiry, used flag.
- `menus`: `restaurant_id`, `foods[]`, update time.
- `orders_new`: order ID, `restaurant_id`, `order_data`, idempotency metadata, timestamps.
- `reviews`: review ID, `restaurantId`, rating, message/comment, optional `orderId`, timestamp.
- `reset_requests`: admin reset request state.
- `tables`: table ID, restaurant ID, number/name/capacity/status.
- `staff`: staff ID, restaurant ID, username/name/role, PIN/credential hash, assigned table IDs, status/auth version, optional photo/face fields.
- `attendance_records`: tenant/staff IDs, check-in/out, photo(s), audit entries, status/date.
- `payroll_entries`: deterministic entry ID, tenant, employee, month, bonus/deduction/status.
- `waiter_calls`: tenant, table, message, status, timestamp.
- `kitchen`, `inventory`, `campaigns`: generic tenant operational collections.
- `staff_audit_logs`: actor/tenant/action/target/details/IP/time.
- `rate_limits`: hashed counter IDs and TTL expiry.

`server/mongoConnection.js` creates only `restaurants.email_normalized` unique partial index and `rate_limits.expiresAt` TTL index. Mongo's built-in `_id` uniqueness supports idempotent order inserts. No explicit unique indexes were found for menu-per-restaurant, staff username, payroll, reviews, attendance-per-day, or table-number constraints. Mongo menu upsert filters on `restaurant_id`, but concurrent upserts can create duplicate menus without a unique index.

`server/mongoDb.js` is a query-contract adapter, not an ORM. It builds equality filters, supports legacy ID/ObjectId/numeric equivalents, and implements most application filtering. Several routes select whole collections and filter tenant rows in application memory, which increases cost and makes isolation harder to audit at scale.

`supabase/schema.sql` contains legacy Postgres tables and RLS settings; it is not the active database. Mongo schema/migration tooling and local-to-Atlas reconciliation are not present. Existing local records were not inspected or migrated.

### API route inventory

| Method + path | Access/behavior |
| --- | --- |
| `GET /`, `GET /api/health` | Public process/DB health. |
| `POST /api/admin-login`, `POST /api/restaurant-login` | Public, rate-limited admin/owner login. |
| `POST /api/restaurants`, `GET /api/restaurants`, `GET /api/restaurants/:id` | Public registration/public fields/list. Contact fields are returned only to admin or matching owner. |
| `PUT/PATCH/DELETE /api/restaurants/:id` | Matching owner/admin; premium flag only admin. `status` is not updateable. |
| `POST /api/owner-change-password`, `POST /api/owner-change-pin` | Matching owner/admin after current credential check/validation. |
| `POST /api/forgot-password`, `POST /api/restaurant-forgot-password`, `GET /api/verify-reset-token/:token`, `POST /api/reset-password`, `POST /api/admin-change-password` | Rate-limited account recovery/change flows. |
| `GET/POST /api/menu/:restaurantId` | Public read; owner/admin token or restaurant password fallback for write. |
| `POST /api/order` | Public rate-limited guest order; menu/table validation and server-side price calculation. |
| `GET /api/order/:restaurantId/:orderId` | Public limited order status/detail lookup. |
| `POST/GET /api/orders/:restaurantId`, `PUT /api/orders/:restaurantId/:orderId`, `PATCH /api/order/:orderId`, `DELETE /api/orders/:restaurantId/:orderId` | Owner/admin/staff role paths vary by endpoint; tenant-scoped filters on order status/delete. |
| `GET/POST /api/reviews`, `DELETE /api/reviews/:restaurantId/:reviewId` | Public create/read; owner/admin tenant check for delete, with the delete-filter flaw in Section 10. |
| `POST /api/waiter-calls/:restaurantId`, `GET /api/waiter-calls/:restaurantId`, `PUT /api/waiter-calls/:restaurantId/:callId` | Public create (rate-limited); GET/PUT currently owner/admin only, causing staff waiter integration failure. |
| `GET/POST/PUT/DELETE /api/tables/:restaurantId[/:itemId]` | Owner/admin; table number/capacity validation and tenant checks. |
| `GET/POST/DELETE /api/{kitchen,inventory,campaigns}/:restaurantId[/:itemId]` | Owner/admin generic tenant lists. |
| `POST /api/staff/:restaurantId/login`, `GET /api/staff/:restaurantId/session`, `/public`, `/:restaurantId`, `/audit`, `POST /api/staff/:restaurantId`, `PATCH /api/staff/:restaurantId/:staffId/status`, `DELETE /api/staff/:restaurantId/:staffId` | Public login/list with rate limits; session/management routes require staff/manager/owner/admin role as applicable. |
| `GET/POST /api/payroll/:restaurantId` | Owner/admin. |
| `GET /api/attendance/:restaurantId`, `GET /api/attendance/:restaurantId/today`, `POST /api/attendance/:restaurantId`, `PATCH /api/attendance/:restaurantId/:recordId` | Owner/admin/manager review; authenticated staff own attendance write; manager moderation. |
| `GET/PUT/DELETE /api/reset-requests[/:id]` | Admin only. |

All API paths are registered from `server/routes/*.js`; unknown `/api` paths return JSON 404. Request JSON is limited to 2 MB.

## 12. Multi-Restaurant Architecture Assessment

### Verified positive controls

- Restaurant IDs are created per restaurant and carried in owner tokens (`sub`) and staff tokens (`restaurantId`).
- Owner role middleware compares token subject to URL restaurant ID.
- Menu reads/writes filter by restaurant ID; guest orders normalize item IDs against that restaurant's menu and validate tables against that restaurant's table records.
- Order read/update/delete operations include restaurant filters in the tested paths; table/staff assignments are validated against tenant rows.
- Current integration tests verify cross-restaurant order access/update isolation and owner access denial for another restaurant.
- Admin uses a distinct role; owner tokens cannot change premium entitlement.

### Gaps / leakage risks

- Review delete is not tenant-filtered at the final delete operation and review IDs are caller-controlled.
- Unfiltered public reviews return raw review rows from all tenants.
- Restaurant deletion leaves related data and does not revoke existing owner tokens; some endpoints can still read retained records.
- Account status is not enforced, so an “inactive” restaurant can still authenticate and use APIs.
- Several collections are read globally and tenant-filtered in JavaScript. Correctness is currently often enforced in application code, but this is inefficient and expands the audit surface.
- No unique menu-per-tenant, staff username, or table-number indexes; duplicate records may violate application assumptions.
- Public order tracking and feedback rely on caller-supplied IDs/anonymous requests rather than customer identity.
- Hundreds-of-restaurants scale, data volume, and Atlas behavior are not verified. Current all-collection scans and missing indexes are not an acceptable scale guarantee.

## 13. Testing and Quality Report

Commands were run from the project directory. MongoDB tests were deliberately disabled for this audit so no database records would be written; integration/unit tests use temporary OS temp directories.

| Check | Result | Notes |
| --- | --- | --- |
| `npm test` | **59 tests; 58 passed, 0 failed, 1 skipped** | The skipped test is the optional MongoDB integration test; `MONGODB_TEST_URI` was not configured. |
| `npm run lint` | **Failed: 68 problems (62 errors, 6 warnings)** | Diagnostics in `src/components/AttendanceScanner.jsx`, `src/context/NotificationContext.jsx`, `src/pages/Admin.jsx`, `AdminLogin.jsx`, `AttendancePage.jsx`, `AttendanceReview.jsx`, `KitchenDashboard.jsx`, `MenuGenerator.jsx`, `OwnerDashboard.jsx`, `RealAttendanceQR.jsx`, `StaffManagement.jsx`, and `WaiterDashboard.jsx`. Includes unused variables and React hook/purity/immutability/effect issues. |
| `npm run build -- --outDir <temporary directory>` | **Passed** | Build output was written under `%TEMP%`, not `dist/`; main JS is 3,158.61 kB (811.49 kB gzip), above Vite's 500 kB advisory threshold. |
| `npm audit --omit=dev` | **Failed: 7 advisories (2 low, 2 moderate, 3 high)** | Production dependency graph only. |
| `npm audit` | **Failed: 13 advisories (2 low, 5 moderate, 5 high, 1 critical)** | Full production + development dependency graph. No `npm audit fix` was run. |
| `npm run test:mongodb` | **Not run against a database** | No dedicated test URI was configured; the optional test was skipped. No Atlas connection attempted. |
| Frontend/E2E/accessibility/mobile | **Not run** | No browser test runner configured; no shared browser pages used. CSS breakpoints are present but real viewport behavior is unverified. |
| Email / deployment / QR phone scan | **Not verified** | Brevo is mocked in tests; no production endpoint or physical phone/printer test was performed. |

## 14. Deployment and Infrastructure Readiness

- **Frontend:** `vercel.json` specifies `npm run build`, `dist`, Vite, and SPA rewrite. This is a plausible static frontend configuration, but no Vercel project/domain/env settings were inspected.
- **Backend:** `server/index.js` binds `0.0.0.0:$PORT` and requires MongoDB before listening. `src/lib/config.js` defaults production API traffic to the configured Render URL. No Render manifest/service config was found; live Render health was not probed.
- **MongoDB Atlas:** server-only `MONGODB_URI`; startup creates two indexes and pings the DB. No live Atlas configuration, access rules, replica, backup, billing, or failover was verified.
- **Cloudflare/custom domains:** no Cloudflare worker/configuration or custom-domain config found in this workspace. Domain DNS, CDN/WAF, caching rules, TLS, and DNS ownership are not verified.
- **HTTPS:** expected from Vercel/Render termination but not configured/enforced in application code or verified in hosting. No HSTS header observed.
- **Environment:** `.env.example` documents server and Vite variables. `.env` was not opened. Ensure `VITE_` variables contain no server secrets; frontend values are public at build time.
- **Images:** no object/media storage integration found; base64 image/photo data is persisted in Mongo/local state.
- **Logging/monitoring:** health route and console logging only. No structured logging, alerting, tracing, uptime monitor, or error reporting service found.
- **Backups/recovery:** no automated backup/restore script or runbook found. Mongo Atlas managed backup configuration is outside repository and unverified.
- **Scalability:** full-collection reads, limited indexes, large inline images, and a 3.16 MB main bundle require remediation/load testing before hundreds of tenants.

**Launch recommendation:** Do not call the project production-ready. First close P0 security findings, complete account lifecycle and role contracts, verify isolated Atlas behavior and backups, run browser E2E on staging, confirm production environment/HTTPS/CORS/email, and rehearse rollback/restore.

## 15. Developer 1 Assignment — Frontend and User Experience

**Primary ownership:** `src/` and frontend-facing workflows. Do not change server authorization contracts without an API contract review with Developer 2.

- Homepage, brand, navigation, registration/login interfaces: `src/pages/Home.jsx`, `Home.css`, `Register.jsx`, `OwnerLogin.jsx`, `OwnerForgotPassword.jsx`, `AdminLogin.jsx`, `ResetPassword.jsx`, `Admin.jsx`, `src/components/Navbar.jsx`, `Features.jsx`, `Footer.jsx` (empty placeholders), `src/styles/login.css`, `register.css`, `navbar.css`.
- Owner dashboard, menu, analytics, settings, feedback: `src/pages/OwnerDashboard.jsx`, `MenuGenerator.jsx`, `src/styles/dashboard.css`.
- Customer menu/cart/checkout/tracking: `src/pages/CustomerMenu.jsx`, `src/lib/menuPolling.js`.
- QR: `src/pages/OwnerQrGenerator.jsx`, `QRPrintPage.jsx`, `RealAttendanceQR.jsx`, `WaiterQRPage.jsx`.
- Waiter/kitchen/report interfaces: `src/pages/WaiterDashboard.jsx`, `KitchenDashboard.jsx`, `WaiterReports.jsx`.
- Staff and attendance UI: `src/pages/StaffLogin.jsx`, `StaffManagement.jsx`, `StaffCheckin.jsx`, `AttendanceCheckin.jsx`, `AttendanceLogin.jsx`, `AttendanceReview.jsx`, `AttendancePage.jsx`, `FaceTest.jsx`, `src/components/AttendanceScanner.jsx`.
- Routing/session integration: `src/App.jsx`, `src/components/StaffRoute.jsx`, `src/lib/config.js`, `src/context/NotificationContext.jsx`, `src/utils/waiterEvents.js`.

**First outputs:** remove fake homepage/product claims or replace with verifiable data; repair waiter/kitchen/attendance/QR UI contracts with Developer 2; unify all table QR links to stable table IDs; show availability and allergens; prevent local-only success from being presented as server success; add route/component E2E tests with Developer 3.

## 16. Developer 2 Assignment — Backend and Database

**Primary ownership:** `server/`, Mongo collection/query contracts, and API behavior. Coordinate response/payload changes with Developer 1 and regression tests with Developer 3.

- API/bootstrap/security: `server/index.js`, `server/security.js`, `server/staffAuth.js`, `server/staffAudit.js`, `server/mail.js`.
- Database: `server/db.js`, `server/mongoConnection.js`, `server/mongoDb.js`, `server/localDb.js`.
- Authentication/restaurant/menu/order/review/operations: `server/routes/auth.js`, `restaurants.js`, `menu.js`, `orders.js`, `reviews.js`, `operations.js`.
- Provisioning and migration reference: `scripts/provision-admin.js`, `supabase/schema.sql`, `supabase/migrations/20261103000500_restaurant_password_reset.sql` (legacy Postgres only).
- Key contracts: restaurant account routes; `/api/menu/:restaurantId`; `/api/order`, `/api/orders/:restaurantId`; reviews; waiter calls; tables; staff session/login/CRUD; attendance; payroll; kitchen/inventory/campaigns.

**First outputs:** fix tenant-filtered review deletion and review read policy; implement restaurant suspend/delete lifecycle and session invalidation; correct waiter permissions/session payloads; unify service-mode order transitions; enforce staff auth version in attendance; add Mongo indexes/schema validation and tenant query filters; define data retention/media storage contracts.

## 17. Developer 3 Assignment — Security, Testing, and Deployment

**Primary ownership:** test strategy, dependency/security gates, environment/deployment verification, and release evidence. Avoid simultaneous implementation edits to `server/security.js`; file security findings and coordinate with Developer 2.

- Tests: all files under `tests/unit/` and `tests/integration/`; add cross-tenant review/delete, suspension, session revocation, waiter-call role, waiter/kitchen transition, attendance PIN, and browser E2E coverage.
- Security/config: `package.json`, `package-lock.json`, `eslint.config.js`, `.env.example`, `server/security.js` review, `server/index.js`, `server/mongoConnection.js`, `public/service-worker.js`.
- Deploy/docs: `vercel.json`, `vite.config.js`, `README.md`; add backend host manifest only after confirming target platform settings.
- Operations: Atlas isolated test database, indexes/migration rehearsal, backup/restore, HTTPS/CORS/proxy verification, logging/monitoring, and production health checks.

**First outputs:** remediate the 13 audit advisories with compatibility tests; make lint a passing gate; add React/browser E2E, accessibility and mobile checks; configure staging-only Vercel/Render/Atlas/Brevo values; document verified host/domain/backup/restore steps without publishing secrets.

## 18. Prioritized Development Roadmap

### P0 — Critical before further release work

**P0-SEC-01 — Remediate audited dependency vulnerabilities**  
- **Owner:** Developer 3; Developers 1/2 review compatibility.  
- **Files:** `package.json`, `package-lock.json`, Vite/ESLint/Express consumers.  
- **Dependencies:** Compatibility matrix and security advisory review.  
- **Expected result:** No unresolved critical/high reachable dependency advisories; updated lockfile.  
- **Acceptance:** `npm audit` reviewed with no critical/high findings or documented non-reachable exceptions; tests, lint, and build pass on Windows and CI.

**P0-SEC-02 — Fix review tenant deletion and scope reads**  
- **Owner:** Developer 2; Developer 3 owns regression tests.  
- **Files:** `server/routes/reviews.js`, `server/mongoDb.js`, `tests/integration/api.test.js`.  
- **Dependencies:** Decide whether raw guest comments are public.  
- **Expected result:** Review mutations can affect only one restaurant; public readers cannot enumerate other tenants unintentionally.  
- **Acceptance:** Two tenants can create identical client-supplied IDs in a test; deleting one leaves the other untouched; missing tenant query is rejected or returns a documented public-safe projection.

**P0-SEC-03 — Enforce restaurant status and deletion lifecycle**  
- **Owner:** Developer 2 for API/data; Developer 1 for Admin UI; Developer 3 for security tests.  
- **Files:** `server/routes/restaurants.js`, `server/security.js`, all tenant routes, `src/pages/Admin.jsx`, `src/pages/OwnerLogin.jsx`, `tests/integration/api.test.js`.  
- **Dependencies:** Product/legal retention decision for hard delete vs soft delete.  
- **Expected result:** Suspended/deleted restaurants cannot authenticate or access APIs; related data/session policy is explicit.  
- **Acceptance:** Inactive status blocks owner login, menu/order/staff/attendance access and new public orders; delete/suspend invalidates tokens; retained data has an approved access/retention policy.

### P1 — Essential platform functionality

**P1-OPS-01 — Repair waiter dashboard role contract**  
- **Owner:** Developer 2 API, Developer 1 UI, Developer 3 tests.  
- **Files:** `server/routes/reviews.js`, `server/routes/operations.js`, `server/staffAuth.js`, `src/pages/WaiterDashboard.jsx`, `src/pages/WaiterReports.jsx`.  
- **Dependencies:** Define waiter-call ownership/assignment and report source of truth.  
- **Expected result:** Waiter staff can load their own session, assigned calls/orders, and update only allowed records.  
- **Acceptance:** Waiter login loads dashboard without 401/403; waiter sees only assigned tenant/table calls; owner/admin access remains; reports use authenticated server data rather than local-only order/problem/incident records.

**P1-ORDER-01 — Align order status state machine**  
- **Owner:** Developer 2 API, Developer 1 kitchen/waiter/customer UI, Developer 3 tests.  
- **Files:** `server/routes/orders.js`, `src/pages/KitchenDashboard.jsx`, `src/pages/WaiterDashboard.jsx`, `src/pages/CustomerMenu.jsx`, `tests/integration/api.test.js`.  
- **Dependencies:** Confirm status vocabulary for waiter and self-service modes.  
- **Expected result:** One documented legal transition map per service mode.  
- **Acceptance:** Full pending-to-completed flow passes for both default waiter and self-service modes; invalid transitions return expected 409; guest status reflects server status.

**P1-ATT-01 — Unify attendance authentication and UX**  
- **Owner:** Developer 1 UI, Developer 2 API, Developer 3 tests/privacy review.  
- **Files:** `src/pages/AttendanceCheckin.jsx`, `AttendanceLogin.jsx`, `StaffCheckin.jsx`, `AttendancePage.jsx`, `src/components/AttendanceScanner.jsx`, `src/pages/RealAttendanceQR.jsx`, `src/pages/eyeDetectionService.js`, `src/pages/QRPrintPage.jsx`, `server/routes/operations.js`, `server/staffAuth.js`.  
- **Dependencies:** Explicit decision on whether biometric verification is a product requirement; legal consent/retention review if retained.  
- **Expected result:** One authenticated attendance flow supports current 6-12 digit PINs/password policy, and no simulation is presented as face recognition.  
- **Acceptance:** New staff can check in/out from every issued route; stale/revoked tokens fail; no random staff selection or simulated confidence exists in a production path; photos are retained/deleted according to policy.

**P1-QR-01 — Standardize table and attendance QR flows**  
- **Owner:** Developer 1 UI, Developer 2 table resolution, Developer 3 device tests.  
- **Files:** `src/pages/OwnerDashboard.jsx`, `OwnerQrGenerator.jsx`, `MenuGenerator.jsx`, `QRPrintPage.jsx`, `RealAttendanceQR.jsx`, `src/lib/config.js`, `server/routes/menu.js`, `server/routes/reviews.js`, `tests/unit/qrPrint.test.js`.  
- **Dependencies:** Stable table-ID contract and staging HTTPS URL.  
- **Expected result:** All new menu/table codes use stable IDs; old-number support is explicit; printed attendance codes resolve to a real flow.  
- **Acceptance:** Add/edit table number without changing QR destination; deleted/foreign table fails safely; scan on Android and iOS staging devices; no unapproved third-party URL leakage.

**P1-MENU-01 — Complete menu item schema and media handling**  
- **Owner:** Developer 1 catalog UI, Developer 2 validation/storage, Developer 3 security checks.  
- **Files:** `src/pages/MenuGenerator.jsx`, `src/pages/OwnerDashboard.jsx`, `src/pages/CustomerMenu.jsx`, `server/routes/menu.js`, `server/routes/orders.js`, Mongo index/schema documentation.  
- **Dependencies:** Product decisions for allergens, ingredient detail, image provider, availability semantics.  
- **Expected result:** Managers maintain supported item attributes; guests see current availability and dietary info; media does not depend on oversized base64 documents.  
- **Acceptance:** Server validates type/size/fields; customer menu labels/hides unavailable products; order API still recalculates prices and rejects unavailable items; image upload works within documented limits.

**P1-ANL-01 — Define and correct dashboard metrics**  
- **Owner:** Developer 1 dashboards, Developer 2 aggregation contract, Developer 3 fixture tests.  
- **Files:** `src/pages/OwnerDashboard.jsx`, `server/routes/orders.js`, `server/routes/reviews.js`, `tests/`.  
- **Dependencies:** Metric definitions, timezone, cancellation/refund policy, customer identity policy.  
- **Expected result:** Accurate documented daily/weekly/monthly revenue and customer/feedback metrics.  
- **Acceptance:** Deterministic fixtures verify time-zone boundaries, canceled/refunded order treatment, unique customer rules, month boundaries, category totals, and average ratings; no metric is displayed as real while hard-coded.

**P1-TEST-01 — Add frontend/browser and tenant regression coverage**  
- **Owner:** Developer 3.  
- **Files:** `tests/unit/`, `tests/integration/`, add browser test config as approved; tested routes in `src/App.jsx`.  
- **Dependencies:** Resolve P0/P1 contracts first; test deployment base URL.  
- **Expected result:** Automated coverage for critical public/customer/owner/admin/staff paths and responsive layouts.  
- **Acceptance:** CI exercises registration, menu, QR URL, customer order/status, waiter/kitchen, feedback, staff attendance, admin suspension, tenant isolation, and mobile layouts; tests use disposable local/isolated Mongo data only.

**P1-DEPLOY-01 — Verify staging-to-production deployment plan**  
- **Owner:** Developer 3 with owner/operator approval.  
- **Files:** `vercel.json`, `vite.config.js`, `.env.example`, `README.md`; add Render/Cloudflare config only if selected.  
- **Dependencies:** Actual project accounts/domains/secrets and isolated staging Atlas.  
- **Expected result:** Documented, reproducible deployment with health checks and correct origins.  
- **Acceptance:** Staging frontend/API health, CORS, HTTPS, reset email, Atlas indexes, auth secret, and QR links pass; no production credentials in Vite; restore/rollback drill recorded.

### P2 — Important scale and operational improvements

**P2-DATA-01 — Add tenant indexes, schema guardrails, and query filters** — Developer 2; `server/mongoConnection.js`, `server/mongoDb.js`, `server/routes/*.js`, migration/runbook docs. Acceptance: report-only duplicate scan, approved indexes for menu/staff/payroll/table/order access, tenant queries performed in Mongo, and isolated Mongo integration test passes.

**P2-MEDIA-01 — Establish secure media and retention policy** — Developers 2/3 with Developer 1 integration; menu/staff/attendance UI and `server/routes/menu.js`, `operations.js`. Acceptance: object storage with access policy, file-type/size validation, photo consent/retention/delete workflow, and no multi-megabyte data URLs in core documents.

**P2-AUTH-01 — Improve credential and session lifecycle** — Developers 2/3, with Developer 1 UI; `server/security.js`, `server/routes/auth.js`, `restaurants.js`, `operations.js`, `src/lib/config.js`. Acceptance: aligned password policy, owner/admin session revocation/rotation, verified proxy trust, and tests for password changes/deactivation.

**P2-OPS-01 — Add observability and recovery runbooks** — Developer 3; `server/index.js`, `server/mail.js`, deployment documentation. Acceptance: structured redacted logs, uptime/error alerts, tested backup restore, Mongo failover/availability checklist, and no secret/PII leakage in logs.

**P2-PERF-01 — Reduce frontend bundle and full-collection work** — Developers 1/2/3; `src/App.jsx`, `src/pages/OwnerDashboard.jsx`, Mongo routes/config. Acceptance: agreed JS budget, route-level code splitting, representative load test, indexed tenant query plans, and no regression to QR/menu startup.

### P3 — Optional polish

**P3-HOME-01 — Finish marketing and accessibility details** — Developer 1; `Home.jsx`, `Home.css`, `index.html`, `public/manifest.json`. Acceptance: live login links, functional footer links, verified claims, reduced-motion support, correct theme metadata, and mobile/accessibility review.

## 19. Release Acceptance Criteria

- `npm test`, `npm run lint`, production build, and frontend E2E all pass in CI; optional Atlas tests use an explicitly isolated database with no production credentials.
- No unresolved critical or high dependency advisory with a reachable application/tooling path; remaining exceptions have an owner and written rationale.
- Tenant matrix passes for restaurants A/B across owner, admin, manager, waiter, kitchen, guest order, reviews, tables, payroll, staff, and attendance.
- Restaurant suspension/deletion prevents all new and existing-token access according to a documented retention policy.
- Customer order pricing comes only from the restaurant's menu; availability/table ownership is enforced; retries are idempotent; status transitions pass in both service modes.
- All active staff routes accept the configured credential policy; attendance writes require current staff membership/auth version; simulated biometrics are not presented as verified identity.
- Menu/table QR URLs use stable IDs, physical-device scans work on HTTPS staging, and no printed QR uses an expired or inconsistent route.
- Public customer feedback and status tracking expose only intended fields and cannot cross tenant boundaries.
- Atlas indexes, backup/restore, mail, TLS/CORS, production secrets, monitoring, and rollback are verified in staging before launch.

## 20. Final Project Risks

1. **Tenant lifecycle and integrity:** review deletion can cross tenant boundaries; restaurant deletion leaves related data accessible through retained tokens; status does not suspend access.
2. **Role integration:** waiter UI/API authorization mismatch makes the staff workflow unreliable; kitchen status transitions disagree for the default service mode.
3. **Attendance assurance:** user-facing face-recognition simulation is not biometric verification; PIN entry conflicts with current staff policy; photos have no verified retention controls.
4. **Dependency exposure:** full audit has one critical and five high findings; some are development-only or may be unreachable in this SPA, but none has been patched or formally waived.
5. **Data scale and correctness:** schema is implicit, indexes are sparse, reads scan whole collections, metrics contain placeholders/estimates, and media is embedded in documents.
6. **Operational readiness:** no Atlas, deployment, domain, Cloudflare, TLS, email, backup, monitoring, or physical-device scan was verified.
7. **Quality gate:** 62 ESLint errors and 6 warnings remain, and there is no React/browser E2E suite.

**Audit limitations:** This is a code/config/test audit, not a penetration test or legal/privacy review. No production service, database, record, credential, email provider, or domain was accessed. Test runs used temporary local files; the optional MongoDB integration test was skipped. No application source, package, configuration, or data file was changed during the audit; only this handover report is being added.