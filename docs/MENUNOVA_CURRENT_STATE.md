# GooMenu (formerly MenuNova) — Current-State Analysis

**Assessment date:** 2026-12-04  
**Scope:** Source review and local test/build/lint commands. Phase 0 changes now make generic kitchen/inventory/campaign upserts tenant-aware and scope review reads/deletes by restaurant. Public guest order tracking remains unchanged and is not customer-session-bound.

## 1. Project Overview

GooMenu is the renamed continuation of the existing MenuNova React restaurant-operations application. The checked-in implementation includes restaurant registration, owner and admin access, public digital menus, dine-in order placement, menu/table management, staff workflows, reviews, attendance utilities and QR tooling.

It is not a verified delivery marketplace, payment processor or production-ready service. The homepage contains promotional examples and claims; those are not evidence of implemented functionality.

The frontend uses React/Vite and calls an Express API. Outside `NODE_ENV=test`, the server selects a MongoDB adapter; tests use a local JSON adapter. `supabase/schema.sql` is a legacy/reference schema, not the active runtime connection.

### Evidence labels

- **Source verified:** present in checked-in implementation.
- **Test verified:** exercised by the available automated suite.
- **Partial:** code exists but is incomplete, inconsistent or placeholder-based.
- **Not verified:** requires browser, live integration, deployment or unavailable environment.
- **Not implemented:** no implementation was found in reviewed source.

## 2. What GooMenu Currently Offers

- Public restaurant signup and owner login.
- Admin login, restaurant listing/deletion and password recovery.
- Public restaurant menus with search, categories, cart, dine-in ordering and order-status polling.
- Owner dashboard with menu, table, QR, order, staff, attendance and reporting areas.
- Staff login and role-gated waiter, kitchen and manager routes.
- Attendance, payroll endpoints, reviews/feedback and QR generation/printing.

The feature set is uneven. Attendance has both an API-backed PIN/photo flow and a separate simulated/local-only face flow. Analytics include estimates/placeholders. `src/pages/KitchenComingSoon.jsx` explicitly identifies advanced kitchen-display functionality as unfinished, although a basic `KitchenDashboard` exists.

## 3. User Roles

| Role | Observed access |
|---|---|
| Guest/customer | Public menu/restaurant data, order submission, limited order status, reviews and waiter calls. No customer account was found. |
| Restaurant owner | Registration/login, tenant-scoped menu, tables, orders, staff, payroll and dashboard operations. |
| Administrator | Admin login, restaurant administration and privileged tenant operations. |
| Waiter | Staff bearer token and waiter dashboard; waiter-call/order API reads allow waiter tokens, but the complete dashboard remains partial because it also requests manager-only staff data. |
| Kitchen staff | Staff token and kitchen order/status UI; status mismatch exists. |
| Manager | Staff-management and operational access. |

`src/App.jsx` declares routes. `server/security.js` handles signed bearer tokens, roles and restaurant ownership. `server/staffAuth.js` handles staff role authorization.

## 4. Complete Feature Inventory

| Feature | Implementation | Current state |
|---|---|---|
| Landing page | `src/pages/Home.jsx`, `Home.css` | Implemented marketing page; examples/testimonials are hard-coded. |
| Restaurant signup | `Register.jsx`, `POST /api/restaurants`, `restaurants` | Implemented; registration and duplicate-email tests pass. |
| Owner/admin auth | `OwnerLogin.jsx`, `AdminLogin.jsx`, `server/routes/auth.js`, `restaurants`, `admins` | Implemented; live deployment not verified. |
| Password recovery | `OwnerForgotPassword.jsx`, `ResetPassword.jsx`, Brevo integration, `password_resets` | Implemented in source; actual email delivery not verified. |
| Menu management | `OwnerDashboard.jsx`, `MenuGenerator.jsx`, `server/routes/menu.js`, `menus` | Implemented; owner dashboard also keeps local backups. |
| Customer menu | `CustomerMenu.jsx`, `GET /api/menu/:restaurantId` | Implemented with cart, search/category, status and feedback states. |
| Customer ordering | `CustomerMenu.jsx`, `server/routes/orders.js`, `orders_new` | Core flow implemented; server validates availability/prices and idempotency. No payment or customer account. |
| Table management | Owner dashboard, `server/routes/reviews.js`, `tables` | CRUD implemented and covered by tests. |
| QR generation | `qrcode.react`, `OwnerQrGenerator`, `QRPrintPage`, owner dashboard | Implemented in multiple paths; link formats and external QR downloads are inconsistent. |
| Waiter calls | Customer menu and waiter dashboard, `waiter_calls` | Guest creation and tenant-scoped listing exist; the list now allows waiter, kitchen, and manager tokens as well as owners/admins. The full waiter dashboard remains partial because of its separate manager-only staff-list request. |
| Kitchen workflow | `KitchenDashboard.jsx`, order API | Basic order board exists; advanced KDS is explicitly coming soon and status contracts conflict. |
| Staff management | `StaffManagement.jsx`, operations routes, `staff` | CRUD/authentication and credential migration exist; scoped tests pass. |
| Attendance | `AttendanceCheckin.jsx`, operations routes, `attendance_records` | API-backed PIN/photo flow exists; competing simulated flows make feature partial. |
| Payroll | Owner dashboard and `/api/payroll/:restaurantId` | Persistence/scoping test exists; complete UI/calculation behavior not verified. |
| Reviews | Customer menu, `server/routes/reviews.js`, `reviews` | Public submit/list and owner delete exist; deletion has a tenant-consistency risk. |
| Analytics/reports | Owner dashboard, `WaiterReports.jsx` | Browser-side aggregation and charts exist; metrics include placeholders/estimates and lack direct calculation tests. |
| Inventory/campaigns | Legacy schema names | No complete active user workflow verified. |

## 5. Page-by-Page UI Documentation

Rendered pages were **not visually inspected**. The following is inferred from source.

| Route | Current source-derived UI |
|---|---|
| `/` | Long animated marketing page with hero, food examples, steps, features, testimonials and partner CTA. |
| `/register` | Restaurant form with validation, loading, error and success states. Uses inline styling and Fraunces/Inter fonts. |
| `/admin-login` | Admin login and password recovery/change UI. |
| `/admin` | Searchable/filterable restaurant administration list with loading/errors and delete action. |
| `/owner-login/:restaurantId` | Owner credential form and dashboard entry. |
| `/owner/:restaurantId` | Large multi-section owner workspace for menu, orders, tables/QR, staff, attendance, analytics and settings. |
| `/menu/:restaurantId[/ :tableId]` | Customer menu with restaurant branding, search/categories, item detail, cart, order tracking, feedback and waiter call. Currency is ETB. |
| `/menu-generator` | Menu/QR utility using local `QRCodeSVG`. |
| `/owner-generator`, `/qr/print/:restaurantId` | QR generation and print/download screens. |
| `/kitchen/:restaurantId` | Polling kitchen order board with status buttons, loading and error states. |
| `/staff-login/:restaurantId`, `/staff/:restaurantId` | Staff sign-in and manager/owner staff administration. |
| `/waiter/:restaurantId[/ :waiterId]` | Waiter calls/orders/staff operational interface; API mismatches make it unreliable for waiter tokens. |
| `/attendance/*` | Staff selection/login, camera/photo capture, review and QR utilities. Multiple overlapping implementations exist. |
| `/attendance/eye`, `/face-test` | Experimental face/eye screens; face confidence is simulated in `AttendancePage.jsx`. |
| Unknown routes | `NotFound.jsx`; several incomplete routes redirect to home. |

Loading/error states are implemented in many API pages, but no single design system governs them. Exact mobile/desktop rendering and accessibility were not browser-verified.

## 6. Current Design System

The landing page uses warm brown/tan and near-black colors: `#8B5E3C`, `#5C3D29`, `#B88A63`, `#211A17`, `#0F0C0A`, white cards and `#F5F3EF` background. `Home.css` adds blurred animated orbs and particles. It imports Fraunces and Plus Jakarta Sans, plus Bootstrap Icons/CDN fonts.

Dashboard pages use additional inline palettes such as gold/brown, green, red and purple. Other pages use Inter, system fonts or generic blue/green attendance styling. The manifest theme color is purple (`#863bff`), inconsistent with the main brown identity. Styling is split among CSS files, inline JSX objects and embedded style blocks. This is a source-derived description, not a visual QA result.

## 7. Frontend Architecture

`src/main.jsx` mounts React StrictMode, BrowserRouter and `App`. `App.jsx` provides routes and wraps `LanguageProvider` and `NotificationProvider`. Pages live in `src/pages`; shared components and guards in `src/components`; API/config and polling helpers in `src/lib`.

The frontend uses `fetch` rather than a generated API client. `src/lib/config.js` selects `VITE_API_URL`, same-origin development behavior or `https://menunova.onrender.com` for production. Vite proxies `/api` to port 5000. Protected requests use bearer authorization; `menuPolling.js` refreshes public menu/order state.

## 8. Backend Architecture

`server/index.js` configures Express, CORS origin checks, a 2 MB JSON limit, security headers, error sanitization, health reporting and route mounting. Route modules are `auth.js`, `restaurants.js`, `menu.js`, `orders.js`, `operations.js` and `reviews.js`.

`server/security.js` implements expiring HMAC tokens, bcrypt comparison, role/tenant checks and rate limiting. `staffAuth.js` provides staff-role authorization; `staffAudit.js` records actions. `server/db.js` selects `localDb.js` only in tests and `mongoDb.js` otherwise. `mongoConnection.js` creates Mongo indexes including normalized restaurant email and rate-limit expiry.

## 9. Database Structure

Observed runtime collection names are: `admins`, `restaurants`, `menus`, `orders_new`, `tables`, `staff`, `attendance_records`, `payroll_entries`, `reviews`, `waiter_calls`, `password_resets`, `reset_requests`, `staff_audit_logs` and `rate_limits`. Legacy schema also names `kitchen`, `inventory` and `campaigns`, but complete active workflows were not verified.

Key structures: a restaurant owns menu/table/order/staff records; menus store a `foods` array; orders store `order_data`; staff records contain role/credential/assignment fields; password resets store hashed token, expiry and used state. The SQL schema is not proof of Mongo constraints. Tenant cleanup and cascade behavior are incomplete (see §15).

## 10. API Documentation

The canonical route-by-route reference is [API_DOCUMENTATION.md](API_DOCUMENTATION.md). It documents all route handlers mounted in `server/index.js`, actual access guards and payloads, plus known authorization/data-scope limitations. The GooMenu master PDF describes target requirements; it does not add routes to the current API.

## 11. User Workflows

1. **Restaurant onboarding:** owner submits `/register`; API validates fields/email/service mode, bcrypt-hashes password, creates restaurant and returns owner token. Owner enters dashboard.
2. **Menu publishing:** owner dashboard updates menu and attempts local backup plus authenticated API write. Public menu reads restaurant, menu and optional validated table from API.
3. **Guest order:** customer selects items and table, submits order. Server resolves items against current menu, rejects unavailable/invalid entries, calculates prices, stores order and supports idempotency. Customer polls status. No payment or delivery flow is present.
4. **Operations:** owner sees orders; kitchen/waiter screens poll or load orders and submit status changes. Role checks and status contracts are inconsistent in specific paths (§15).
5. **Staff:** staff credential login returns an expiring scoped token; successful legacy PIN login upgrades credential storage. Staff access is constrained by role/restaurant in API middleware.
6. **Attendance:** current check-in page obtains staff list, asks for PIN, authenticates, captures photo and posts attendance. A different eye/face page writes local data and uses random confidence; do not treat it as identity verification.
7. **Feedback:** guest can post rating/message. Public listing requires a restaurant ID and supports current and legacy tenant fields; owner deletion includes the tenant predicate in its final database operation.
8. **Recovery:** API generates random reset token, stores a hash with expiry/use state and uses Brevo email. Actual delivery depends on configured provider account and was not verified.

## 12. Authentication and Security

`server/security.js` signs base64url payloads with HMAC-SHA256 and an expiry. Production startup validates `AUTH_SECRET` (non-placeholder, at least 32 bytes). Passwords use bcrypt. Restaurant owner tokens carry owner role and restaurant ID; admin tokens carry admin role; staff tokens carry role, restaurant and staff identity. API middleware enforces owner tenant scope for many writes.

Observed controls include request rate limits, bounded JSON payload size, CORS allowlisting, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, no-store cache header, token hashing for reset storage, one-time/expiry reset checks, legacy staff PIN migration/lockout, tenant-and-record conflict keys for generic operational upserts, and tenant-scoped review listing/deletion. These controls do not establish a complete security audit. Public order tracking is limited by an order identifier rather than an authenticated customer session. A dev auth bypass exists only with development flag and loopback checks; never enable in production.

Environment **names only** (values deliberately omitted): `MONGODB_URI`, `MONGODB_DB_NAME`, `MONGODB_TEST_URI`, `MONGODB_TEST_DB_NAME`, `AUTH_SECRET`, `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, `BREVO_SENDER_NAME`, `ADMIN_EMAIL`, `FRONTEND_URL`, `TRUST_PROXY_HOPS`, `PORT`, `VITE_APP_URL`, `VITE_API_URL`, `VITE_API_PROXY_TARGET`; optional rate settings `RATE_LIMIT_MAX`, `RATE_LIMIT_DISABLED`. See `.env.example` for comments/defaults. Repository contains `.env`; its secret values are not reproduced here.

## 13. External Integrations

- **MongoDB:** runtime persistence outside test mode; live connection not tested.
- **Brevo SMTP API:** `server/mail.js` calls `https://api.brevo.com/v3/smtp/email` for password recovery; delivery not verified.
- **Google Fonts / jsDelivr:** referenced by styles and pages; browser network availability not tested.
- **QRServer:** some owner dashboard QR download/print paths embed `api.qrserver.com`; the URL being encoded is sent to a third party. Other QR screens generate locally using `qrcode.react`.
- **Browser APIs:** camera/media devices, localStorage, service worker, canvas and audio are used by attendance/notifications. Device permissions and install behavior not tested.
- **Vercel configuration:** `vercel.json` rewrites all paths to `index.html` and builds Vite output. README describes API hosting separately; live hosting is not verified.

## 14. Testing Results

Executed on 2026-12-04 from the project directory:

| Command | Result |
|---|---|
| `npm test` | Passed: 63 tests, 62 passed and 1 optional MongoDB integration test skipped. Coverage includes tenant-collision operational upserts and tenant-scoped review listing/deletion. API tests run against the test-mode local JSON adapter, not live MongoDB. |
| `npm run build` | Passed. Vite built production assets. Main JS bundle was about 3.16 MB minified (about 812 KB gzip); Vite warned chunks exceed 500 KB. |
| `npm run lint` | Failed: 62 errors and 6 warnings. Output includes React hook/effect ordering and render-purity issues across pages, including `AttendancePage.jsx`, dashboard pages and other components. |

`npm run test:mongodb` was also invoked but skipped because `MONGODB_TEST_URI` was not configured; no live MongoDB connection was attempted. ESLint passed on the Phase 0 source and test files changed in this pass. The available tests are not browser end-to-end tests. No screenshot, responsive-device run, QR physical scan or live email test was done.

## 15. Known Bugs and Incomplete Features

Evidence below was checked against the current source and test/lint output. Phase 0 changed generic operational upsert conflict identity and review listing/deletion scoping; other findings remain as stated.

| Finding | Evidence and impact |
|---|---|
| Waiter dashboard remains partial | `server/routes/reviews.js` now allows waiter, kitchen, and manager roles to read their restaurant's waiter calls. `WaiterDashboard.jsx` also requests `/api/staff/:restaurantId`, which is manager-only for staff tokens; a waiter can still fail the combined dashboard load on that separate request. |
| Kitchen order status mismatch | `KitchenDashboard.jsx` sends `ready_for_collection`; `server/routes/orders.js` enforces service-mode/role transitions. For waiter-mode flow the accepted server transition differs (audit/source evidence identifies expected `ready`), so the control can fail. |
| Public guest order tracking is not session-bound | `GET /api/order/:restaurantId/:orderId` returns a limited view without authenticating the customer session. The endpoint remains unchanged in Phase 0; a correct compatibility policy is deferred. |
| Restaurant deletion lifecycle | Restaurant delete removes the restaurant record; no coordinated deletion/tombstone of orders, attendance, staff, reviews, etc. was found. Orphaned tenant data and lingering token access are concerns. |
| Status/suspension semantics | Restaurant status is represented in data/UI, but update path does not appear to support changing it and login/menu/order operations do not consistently block inactive tenants. |
| Attendance simulation | `AttendancePage.jsx` estimates “face” from pixel brightness and `verifyFace()` uses `Math.random()` confidence, then writes localStorage. This is not face matching or server-verified attendance. `/attendance/eye` mounts the component without required props in route declaration. |
| Attendance credential mismatch | `AttendanceCheckin.jsx` accepts exactly four-digit PIN input; server staff credential supports a broader length range and provisioning policy described in source/audit. Some legitimate credentials cannot be entered there. |
| Competing attendance pathways | API-backed photo check-in coexists with local-only simulation, QR scanner and face/eye test routes. The flows do not represent one consistent attendance contract. |
| QR inconsistency/privacy | Some QR paths encode stable table IDs; others use table numbers and external QRServer downloads. Changed/ambiguous table numbers can make links unreliable; URL is disclosed to external QR provider. Physical output/scans unverified. |
| Analytics quality | Owner dashboard calculates metrics in client and includes zero/placeholder customer metrics and estimated financial values. No dedicated verified aggregation endpoint or direct analytics calculation tests found. |
| Local/browser persistence divergence | Dashboard uses localStorage backups/fallbacks while API stores shared data; failures can make UI appear saved locally without durable server state. |
| Large component/bundle | `OwnerDashboard.jsx` and `WaiterDashboard.jsx` are very large; production JS chunk is 3.16 MB and exceeds Vite’s 500 KB advisory threshold. No code splitting evident from build output. |
| Lint failures | `npm run lint` reports 62 errors / 6 warnings. Specific observed errors include synchronous state updates in effects, use-before-declaration of camera callbacks in `AttendancePage.jsx`, and impure `Date.now()` use in render paths. |
| Visual inconsistency | Home uses warm palette, manifest says purple, attendance pages use blue/green, and dashboard styles are mostly inline. No rendered cross-device UI was checked. |
| Dependency risk | `npm audit` was not run as part of this task. Existing `MENUNOVA_COMPLETE_PROJECT_AUDIT_AND_HANDOVER.md` reports advisories, but current dependency audit status is **Not verified here**; do not treat that prior report as a fresh scan. |

## 16. Performance and Technical Debt

- Main JS bundle: 3,159.37 kB minified, 811.66 kB gzip; build warns chunks >500 kB.
- Large monolithic dashboard components and inline styling increase maintenance and rendering/debugging cost.
- API calls are page-managed `fetch` calls, and several views poll frequently (Kitchen dashboard every 3 seconds); request/load behavior at scale is not measured.
- Client-side aggregation and downloading records can become costly as tenant history grows.
- LocalStorage fallbacks create split-brain risk with server persistence.
- Mixed legacy data shapes (nested staff, camelCase/snake_case fields) increase normalization and authorization complexity.
- Lint fails and no browser E2E or performance benchmark was run.

## 17. Deployment Status

Source includes Vite development/build scripts, Express backend, `vercel.json` SPA rewrite/build settings, and README-described separate API deployment. Production frontend fallback API host is `https://menunova.onrender.com`; this is a code default, **not proof that endpoint is live**. MongoDB Atlas is required for normal non-test server start. `.env.example` documents configuration names. Actual Render/Vercel/Atlas deployment, health, TLS, secrets, backups, monitoring and email sender were not verified.

## 18. Production Readiness Assessment

**Assessment: not verified as production-ready.** Strengths are a working production build and meaningful API tests for key tenant/auth/order flows. Blockers include failed lint, waiter/kitchen workflow defects, attendance simulation and competing flows, review-delete tenant risk, orphan data lifecycle, placeholder analytics, large bundle, lack of browser E2E, and unverified live services. Treat this as a substantial prototype/early operational application rather than an assured production release.

## 19. Missing Features and Limitations

- **Not implemented in reviewed source:** customer accounts/history, payment capture/refunds, delivery dispatch/tracking, verified customer identity, and a live marketplace/catalog.
- **Partial:** full kitchen ticket/station/timer/notification system; accurate analytics/financial ledger; reliable unified attendance/biometric flow; waiter dashboard; standardized QR/table links.
- **Not verified:** real MongoDB/Atlas deployment, real email delivery, deployed frontend/API, mobile browser operation, print/scanner compatibility and production monitoring/backups.
- Do not interpret landing-page copy, package presence, legacy schema names or `KitchenComingSoon` descriptions as proof of completed functionality.

## 20. Complete Project Folder Structure

Relevant tracked/source tree observed (generated `node_modules` and `dist` omitted):

```text
menunova-main/
├── data/                         # local JSON data files
├── docs/                         # current-state report (this file)
├── public/                       # PWA assets, models, sounds, icons
├── scripts/                      # admin provisioning script
├── server/
│   ├── routes/                   # auth, restaurants, menu, orders, operations, reviews
│   ├── db.js, localDb.js, mongoDb.js, mongoConnection.js
│   ├── security.js, staffAuth.js, staffAudit.js, mail.js, index.js
├── src/
│   ├── assets/
│   ├── components/               # shared UI, attendance scanner, route guard
│   ├── context/                  # language and notifications
│   ├── lib/                      # API config and menu polling
│   ├── pages/                    # marketing, owner/admin/customer/staff pages
│   ├── styles/                   # dashboard/login/navbar/register CSS
│   ├── utils/                    # waiter events
│   ├── App.jsx, main.jsx
├── supabase/                     # legacy schema and migration artifacts
├── tests/                        # unit and integration tests
├── .env.example, .gitignore
├── eslint.config.js
├── index.html, package.json, package-lock.json
├── README.md
├── MENUNOVA_COMPLETE_PROJECT_AUDIT_AND_HANDOVER.md
├── PHASE-1-AUDIT.md
├── reviews.json
├── vercel.json, vite.config.js
```

Principal page files include `Admin.jsx`, `AdminLogin.jsx`, `AttendanceCheckin.jsx`, `AttendanceLogin.jsx`, `AttendancePage.jsx`, `AttendanceReview.jsx`, `CustomerMenu.jsx`, `Home.jsx`, `KitchenDashboard.jsx`, `KitchenComingSoon.jsx`, `MenuGenerator.jsx`, `OwnerDashboard.jsx`, `OwnerLogin.jsx`, `OwnerQrGenerator.jsx`, `Register.jsx`, `ResetPassword.jsx`, `StaffManagement.jsx`, `WaiterDashboard.jsx` and `WaiterReports.jsx`.

## 21. Final Summary

GooMenu (formerly MenuNova) currently provides a React/Express restaurant operations application with public dine-in menus and orders, owner/admin management, staff roles, QR utilities, reviews and attendance/payroll components. Core API registration, order validation, tenant isolation and staff/auth flows have meaningful test coverage on the local JSON test adapter. The production frontend build succeeds.

The waiter-call list API allows staff-role access, but the complete waiter dashboard remains partial because another dashboard request requires manager access. Order status names and role transitions remain inconsistent. Other significant gaps are unsafe review data scoping/deletion, incomplete restaurant data lifecycle, simulated face verification, inconsistent attendance/QR flows, and estimated analytics. Live database, email, deployment and rendered UI were not verified. **Actual running UI: No, not visually verified.**

## Appendix A — GooMenu Target Context

This appendix records the later product specification supplied for the continuation of this project. It is **target-state guidance, not evidence that these capabilities currently exist**.

### Product identity and compatibility intent

The official future brand is **GooMenu**, formerly MenuNova. GooMenu is intended to continue the existing codebase and preserve existing restaurant accounts, customer data, APIs, QR links, integrations and functionality. The specification requires backward-compatible rebranding rather than a new application or database. No GooMenu-wide rebranding was performed as part of Phase 0; its application changes are limited to tenant-safe upserts and review scoping.

### Target roles

The target model includes platform administrator, restaurant owner, restaurant manager, waiter, kitchen staff and customer/guest. The current source has corresponding admin, owner, waiter, kitchen, manager/staff and guest concepts, but the target permission model is broader: administrator approval/suspension, configurable manager permissions, complete employee recovery/revocation and auditable platform settings are not currently verified as complete.

### Target functional requirements versus current evidence

| Target requirement | Current-state gap |
|---|---|
| Admin approval/rejection and active/suspended restaurant lifecycle | Registration immediately creates an active restaurant; status enforcement and approval workflow are not complete. |
| Complete role-based recovery and session invalidation | Admin/owner reset paths exist; complete manager/employee recovery and reliable revocation are not verified. |
| Menu categories, ingredients, allergens, images and availability | Menu foods/prices/availability are supported; complete ingredient/allergen/image lifecycle is not verified. |
| Stable table-ID QR codes everywhere | QR is implemented but paths mix table IDs and numbers; some downloads use QRServer. |
| Consistent order state machine: pending, accepted, preparing, ready, collected, completed, cancelled | Order statuses exist, but waiter/kitchen UI and backend transition names conflict. |
| Real-time waiter/kitchen notifications | Current implementation uses polling, local notifications and sounds; no WebSocket/SSE implementation was verified. |
| Fully tenant-scoped reviews and reports | Review listing requires `restaurantId` and filters current and legacy tenant fields; deletion includes the tenant predicate. Reports are partly client-side. |
| Backend-enforced attendance identity and corrections | API-backed PIN/photo flow exists, but simulated face/eye flow and multiple competing routes remain. |
| Transparent payroll records, allowances, deductions and payment status | Payroll endpoints/persistence exist; complete calculation and payment workflow is not verified. |
| Reliable daily/weekly/monthly revenue and customer metrics | Analytics include placeholders/estimates and lack direct calculation tests. |
| Cross-device consistency and efficient synchronization | Shared API/database exists, but localStorage fallbacks and polling create divergence/performance risks. |
| Pagination, indexes, media storage, monitoring, backups and restoration testing | Not verified as complete; several paths read full collections and use base64/local storage. |

### Target non-functional requirements

The GooMenu specification calls for backend authorization, strict restaurant isolation, secure reset/session handling, XSS/CSRF/injection protection, efficient tenant-aware queries, pagination, scalable notifications, responsive accessible UI, maintainable components/API contracts, data relationships/transactions, backups and restore testing. Current evidence supports some foundations—bcrypt, signed tokens, rate limiting, CORS/security headers, tenant checks and API tests—but does not demonstrate the complete target standard.

### Target architecture direction

The specified continuation remains React 19/Vite 8/React Router 7, Node/Express REST API and MongoDB using the existing driver/adapter. Email, secure object storage, real-time transport, hosting and HTTPS are target integrations. Existing Supabase SQL artifacts remain legacy/reference unless future implementation evidence proves otherwise. This report does not authorize or implement architecture changes.

### Rebranding status

Rebranding is **not implemented**. Current source and documentation still contain MenuNova/menunova references, including `package.json`, page copy, API/service names, environment names, README and existing audit documents. A future GooMenu rebrand must first inventory visible references, preserve technical identifiers and old QR/API compatibility, update metadata/PWA/email/UI copy, and report remaining references. No GooMenu-wide rebranding was performed in Phase 0.

### Specification boundary

The complete nine-page GooMenu Master Development & Project Completion PDF was reviewed, including the development roadmap, testing/acceptance criteria, security rules, required documentation, and definition of done. Its target requirements are not evidence of implemented behavior. The API reference and current-state gaps distinguish source-verified routes from planned features.