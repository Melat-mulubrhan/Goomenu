# GooMenu (formerly MenuNova)

GooMenu is the renamed continuation of the existing MenuNova restaurant platform, not a new application. This repository retains the original React frontend, Express API, MongoDB data model, account flows, and customer/QR routes. Preserve those compatibility boundaries while implementing GooMenu requirements.

The current application provides public digital menus and guest orders, owner/admin dashboards, staff workflows, table and QR tools, reviews, attendance, and payroll records. Completeness varies by feature: approval/suspension, complete real-time workflows, full reporting, and several other requirements remain unfinished. See [the current-state analysis](docs/MENUNOVA_CURRENT_STATE.md) and [API documentation](docs/API_DOCUMENTATION.md) for source-verified behavior and gaps.

The source still contains visible MenuNova branding in parts of the UI, metadata, and email templates. Updating this README does not mean the application-wide GooMenu rebrand is complete. Keep technical identifiers, existing API paths, deployment settings, customer links, and QR compatibility unchanged unless a separately reviewed change requires otherwise.

## Requirements

- Node.js 22.12 or newer
- npm
- A MongoDB Atlas cluster

## Quick start

```bash
cp .env.example .env
npm install
npm run start-all
```

Before starting the API, set `MONGODB_URI` in `.env` and allow your development machine's IP in MongoDB Atlas Network Access. The API does not start without a successful MongoDB connection.

| Service | URL |
| --- | --- |
| Frontend | http://localhost:1576 |
| API | http://localhost:5000 |
| Health check | http://localhost:5000/api/health |

`npm run start-all` runs Vite and the API together. Use `npm run dev` or `npm run backend` to start only one of them.

A fresh Atlas database is not seeded with demo accounts. The backend contains working persistence for multiple application features, but it does not migrate legacy Supabase data or provision sample business records. Use the one-time admin setup below for a new database.

## Configuration

Copy `.env.example` to `.env`. Git ignores `.env`. The API loads it from the project root. Do not commit credentials or place `MONGODB_URI` in any `VITE_` variable. Vite exposes `VITE_` values to the browser.

| Variable | Required | Purpose |
| --- | --- | --- |
| `MONGODB_URI` | Yes, except in tests | MongoDB Atlas connection URI. Keep it server-side and out of `VITE_` variables. |
| `MONGODB_DB_NAME` | No | Optional database name override. If omitted, the driver uses the database name in the URI. |
| `MONGODB_TEST_URI` | MongoDB integration tests | Separate non-production MongoDB connection URI. Never point it at production. |
| `MONGODB_TEST_DB_NAME` | MongoDB integration tests | Test database name; must start with `menunova_test_`. Test rows are uniquely named and removed, but the test never drops a database. |
| `AUTH_SECRET` | Production | HMAC secret for login tokens. Use a long random value, for example `openssl rand -hex 32`. |
| `BREVO_API_KEY` | For password resets | Brevo API key; required to send admin and restaurant reset emails. |
| `BREVO_SENDER_EMAIL` | For password resets | Verified Brevo sender email address; required. |
| `BREVO_SENDER_NAME` | No | Sender name. The current mail template still uses legacy MenuNova branding when no name is configured. |
| `ADMIN_EMAIL` | No | Documented admin contact. |
| `FRONTEND_URL` | Production | Origin allowed by CORS and the base of reset links. |
| `TRUST_PROXY_HOPS` | No | Trusted proxy count for client IP extraction; defaults to `1` in production and `false` otherwise. Set to match the hosting proxy topology. |
| `PORT` | No | API port. Defaults to `5000`. Render sets this. |
| `VITE_API_URL` | No | Explicit API base URL for the frontend. Development defaults to the Vite `/api` proxy; production defaults to the hosted API. |
| `VITE_API_PROXY_TARGET` | No | Express API origin for the Vite development proxy. Defaults to `http://127.0.0.1:5000`. |
| `VITE_APP_URL` | No | Public app URL used when building links. Defaults to `http://localhost:1576`. |

In development and tests, an omitted `AUTH_SECRET` is generated for the current process; tokens signed with that fallback stop working after a restart. Production does not use this fallback: startup fails before connecting to the database unless `AUTH_SECRET` is set to a non-placeholder value of at least 32 bytes. Generate a unique random value for each environment and keep it outside source control. Replacing the value invalidates existing login tokens.

Optional rate-limit overrides, read by the API and unset in the example file:

- `RATE_LIMIT_MAX` defaults to `30` requests per minute for each client IP and path.
- `RATE_LIMIT_DISABLED=true` turns the limiter off. Tests set this. Do not set it in production.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite dev server on port 1576. |
| `npm run backend` | API on `0.0.0.0:$PORT`. |
| `npm run start-all` | Frontend and API together. |
| `npm run build` | Production frontend build in `dist/`. |
| `npm run preview` | Serves the production build locally. |
| `npm test` | Unit and integration tests. |
| `npm run test:mongodb` | Optional real MongoDB adapter integration test; skipped when `MONGODB_TEST_URI` is unset. |
| `npm run lint` | ESLint. |

## Architecture

```text
browser  →  Vite / Vercel (React)  →  Express API  →  MongoDB Atlas
                                              ↘  test-only local JSON adapter
```

In development the frontend calls the same-origin Vite `/api` proxy, which defaults to `http://127.0.0.1:5000`. A production build defaults to the existing `https://menunova.onrender.com` API. These are legacy deployment identifiers; configure `VITE_API_URL` or update `BACKEND` in `src/lib/config.js` only when intentionally changing the API host.

The API listens on `0.0.0.0` so a host such as Render can reach it. Startup requires a reachable MongoDB instance and never falls back to another database. `GET /api/health` pings MongoDB and returns `{ "ok": true, "mode": "mongodb", "connected": true }`; an unavailable database returns HTTP `503` with `connected: false`. Automated tests use the local JSON adapter.

The React frontend communicates with the API; it does not connect directly to MongoDB. Existing Supabase schema and migration files are retained as legacy data/reference artifacts and are not used by the running backend.

`data/` is gitignored. The JSON adapter is used only by automated tests; production operations use MongoDB Atlas.

## Database

Outside tests, the MongoDB adapter is the runtime persistence layer for the route-backed application collections, including restaurants, menus, orders, tables, staff, attendance, payroll, reviews, waiter calls, reset records, and audit/rate-limit data. Restaurant registration uses bcrypt password hashes and normalized-email uniqueness. This implementation does not migrate legacy Supabase data; the SQL schema and migrations remain reference artifacts and are not used by the running backend.

The legacy Supabase schema includes these entities; this table does not mean Supabase is the active runtime database:

| Table | Contents |
| --- | --- |
| `admins` | Admin accounts and password hashes. |
| `password_resets` | Single-use admin and restaurant reset-token hashes. They expire after 30 minutes. |
| `restaurants` | Restaurant profile, password hash, and PIN hash. |
| `menus` | One JSON menu per restaurant. |
| `orders_new` | Orders. Item details are in `order_data`. |
| `reviews` | Guest reviews. |
| `reset_requests` | Admin-only reset queue. |
| `tables`, `staff`, `kitchen`, `inventory`, `campaigns` | Owner operational lists. |
| `waiter_calls` | Table assistance requests. |

Passwords are bcrypt hashes. New owner PINs are hashed. The API never returns `password` or `pin`.

### Initial admin setup

A fresh Atlas database has no admin account, and the application has no public admin registration endpoint. An authorized maintainer can provision the first admin once from the project root:

1. Configure the server-side `MONGODB_URI` and, if needed, `MONGODB_DB_NAME` in `.env`. Confirm they point to the intended Atlas database.
2. From the project root, run `node scripts/provision-admin.js` in an interactive terminal. Ensure `NODE_ENV` is not set to `test`; the script refuses test mode so it cannot use the test-only JSON adapter. It prompts for an email and a password without echoing the password. Choose a strong password of at least 12 characters.
3. The script lowercases the email, stores only a bcrypt password hash, and refuses to proceed if an admin already exists. It inserts only into `admins`; concurrent script runs cannot both provision an account.
4. Sign in at `/admin-login`. Keep `.env` and the password private.

The script does not reset or modify existing accounts. If an admin already exists, use the existing password-reset flow rather than rerunning provisioning. The local JSON admin fixture is for automated tests only and is not an Atlas account.

## Application routes

| Path | Who uses it |
| --- | --- |
| `/` | Marketing home. |
| `/register` | Create a restaurant and receive an owner session. |
| `/admin-login`, `/admin` | Admin sign-in and restaurant list. |
| `/owner-forgot-password/:restaurantId` | Request a restaurant password reset link by email. |
| `/reset-password/:token` | Complete an admin or restaurant password reset. |
| `/owner-login/:restaurantId`, `/owner/:restaurantId` | Owner sign-in and dashboard. |
| `/menu/:restaurantId` and `/menu/:restaurantId/:tableId` | Guest menu and ordering. |
| `/menu-generator`, `/owner-generator` | Menu and owner QR tools. |
| `/qr/print/:restaurantId` | Printable QR codes. |
| `/staff-login/:restaurantId`, `/staff/:restaurantId`, `/staff-checkin/:restaurantId/:employeeId` | Staff login, manager/owner staff management, and check-in. |
| `/waiter/:restaurantId`, `/waiter/:restaurantId/:waiterId` | Waiter view. |
| `/waiter-qr/:restaurantId/:waiterId` | Waiter QR page. |
| `/kitchen/:restaurantId` | Kitchen order dashboard. |
| `/attendance/login/:restaurantId`, `/attendance/checkin/:restaurantId`, `/attendance/review/:restaurantId` | Attendance. |
| `/attendance/eye`, `/attendance/scan`, `/attendance-qr/:restaurantId`, `/face-test` | QR and face attendance tools. |

Unknown paths render the not-found page.

## API

The API is an existing Express REST API under `/api`; use the source-verified [API documentation](docs/API_DOCUMENTATION.md) for routes, request shapes, access rules, known inconsistencies, and planned capabilities. Send JSON. Protected endpoints require a bearer authorization token. Admin/owner tokens expire after 12 hours; staff tokens expire after 8 hours. Owners are scoped to their restaurant, and staff access depends on role and restaurant.

Important current-state differences from the GooMenu target: registration immediately creates an active restaurant and returns an owner token (there is no admin approval flow); there is no suspension enforcement workflow; there is no payment, delivery, customer-account, live WebSocket/SSE, analytics aggregation, or media-upload API. Review reads now require a restaurant ID and review deletion is tenant-scoped; generic kitchen/inventory/campaign upserts use a tenant-and-record conflict key. Public guest order lookup is still ID-only and not bound to the customer's session. See the [API reference](docs/API_DOCUMENTATION.md) for access rules and remaining limitations. Treat the PDF as requirements, not proof that those capabilities exist.

The Express app uses JSON and returns JSON for unknown `/api` routes. Request bodies are limited to 2 MB. CORS allows `FRONTEND_URL`, `http://localhost:1576`, `http://127.0.0.1:1576`, and non-browser clients that send no `Origin`.

### Existing staff PIN migration

New and changed staff PINs must contain 6–12 digits and are hashed by the server with bcrypt (cost 12); raw PINs and hashes are excluded from staff API responses. Staff login uses both a shared per-IP limit (30 requests per minute by default) and a per-IP/restaurant/staff-identifier limit (5 attempts per 15 minutes). Production limits use the Mongo-backed shared limiter; tests use the in-memory adapter.

Existing bcrypt hashes remain valid. For backward compatibility, a plaintext legacy `pin` is accepted only for its staff member in the matching restaurant. After a successful comparison, the server conditionally writes a bcrypt hash and clears the plaintext field; concurrent logins are handled without replacing an already-current hash. An incorrect PIN does not alter the stored legacy credential. Dormant staff records may therefore still contain plaintext PINs until that staff member logs in or an authorized manager changes their credential. This is intentionally a gradual, account-preserving migration, not a complete migration of every stored record.

Do not silently reset PINs or run a bulk migration against production. To retire dormant plaintext records safely, first plan user notification and a report-only inventory in a separately approved, backed-up non-production workflow. Encourage affected staff to sign in, which migrates their existing PIN without changing it. For accounts that cannot sign in, use an explicitly authorized staff credential reset with the employee and manager, then verify access. A bulk conversion should only be considered after a restored-copy rehearsal, account/record reconciliation, rollback planning, and explicit approval. No production inventory, migration, or reset is part of the application workflow.

The separate owner dashboard “quick PIN” remains a four-digit convenience lock stored in browser local storage (SHA-256 client-side); it is not the owner/admin API authentication factor. It should not be treated as a security boundary or as a staff credential.

## Tests

```bash
npm test
```

Tests use Node’s built-in runner with `NODE_ENV=test` and a temporary `LOCAL_DB_PATH`. They do not connect to Atlas or read/write `data/local-db.json`.

- `tests/unit/localDb.test.js` covers queries and column filtering.
- `tests/unit/security.test.js` covers token signing, tampering, expiry, and password comparison.
- `tests/integration/api.test.js` covers guest, owner, admin, and staff flows, including staff PIN hashing/migration, incorrect PIN behavior, identifier and IP rate limits, reset-token reuse, and rejected origins.
- `tests/integration/rateLimit.test.js` checks that repeated logins return `429`.

## Deployment

**Frontend.** `vercel.json` builds with Vite and rewrites every path to `index.html`. Configure the frontend API URL as needed and set `VITE_APP_URL` for public app links. Set `FRONTEND_URL` on the API to the frontend site's origin.

**API.** Run `node server/index.js` (`npm run backend`). The process binds `0.0.0.0` and uses `PORT`. Configure `MONGODB_URI` (and optionally `MONGODB_DB_NAME`), `AUTH_SECRET`, and `FRONTEND_URL`. Add Brevo variables when reset email should actually send.

Password reset links are sent only by email. They contain random single-use tokens; the database stores only token hashes. Restaurant reset requests go directly to the registered address and do not require Admin approval.

After a frontend host change, update the production API origin in `src/lib/config.js` and redeploy both sides.

## Project layout

```text
src/                 React app. Pages are in src/pages. Shared config is src/lib/config.js.
server/index.js      Express app. Imports do not start the listener; running the file does.
server/routes/       Auth, restaurants, menu, orders, operations, and reviews.
server/security.js   Tokens, password checks, rate limits, CORS origins, and error cleanup.
server/db.js         Selects MongoDB at runtime and local JSON only in tests.
server/mongoConnection.js Shared MongoDB client, connection, ping, and shutdown.
server/mongoDb.js    Mongo-backed adapter preserving the existing route query contract.
server/localDb.js    JSON database used by automated tests.
server/mail.js       Brevo password-reset email.
supabase/schema.sql  Postgres schema and row-level security.
supabase/migrations/ Existing-database schema updates.
tests/               Unit and integration tests.
```

The route-by-route reference and implementation gaps are maintained in [docs/API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md). Historical audit notes are in [docs/MENUNOVA_CURRENT_STATE.md](docs/MENUNOVA_CURRENT_STATE.md).

## Security notes

- Rotate `AUTH_SECRET` if it leaks. Rotating it signs everyone out.
- Keep `MONGODB_URI` server-side and leave `RATE_LIMIT_DISABLED` unset.
- The local JSON adapter's demo accounts are test-only; provision an Atlas admin using the one-time setup instructions above.
- Registration is public and rate limited so a restaurant can be created from `/register`. Protected changes require an owner/admin token or an allowed staff token, depending on the endpoint.
