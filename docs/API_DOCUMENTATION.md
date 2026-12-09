# GooMenu API Documentation

GooMenu is the renamed continuation of the existing MenuNova application. This reference documents the Express routes currently mounted by `server/index.js`; it does not describe the PDF target requirements as implemented features. Legacy paths and internal identifiers are retained for compatibility.

**Source review date:** 2026-12-04  
**Base path:** `/api`

## Conventions and authentication

Requests and responses use JSON. Protected endpoints require a bearer token in the Authorization header.

| Principal | Token claims | Lifetime | Scope |
| --- | --- | --- | --- |
| Administrator | `role: "admin"` | 12 hours | Platform-wide routes that allow administrators. |
| Restaurant owner | `role: "owner"`, `sub: restaurantId` | 12 hours | Own restaurant only. |
| Staff | `role: "staff"`, `restaurantId`, `sub: staffId`, `staffRole` | 8 hours | Role- and restaurant-scoped routes. Staff roles include `manager`, `waiter`, and `kitchen`. |

Most protected operations return `401` when authentication is missing or invalid and `403` when the principal is not authorized. The exact route handlers are authoritative: some routes allow only owners/admins, while others also allow selected staff roles. Rate-limited endpoints can return `429`; server errors are returned as JSON. Express limits JSON request bodies to 2 MB. Unknown `/api` paths return JSON `404`.

Admin and owner tokens use HMAC-SHA256. Staff PIN/password login is rate-limited (30 requests per minute by IP plus 5 attempts per 15 minutes per IP/restaurant/identifier). Production rate limits use MongoDB-backed storage; tests use the test adapter.

## Health

| Method and path | Access | Behavior |
| --- | --- | --- |
| `GET /api/health` | Public | Reports the active database mode and connectivity. The test-only local adapter reports `{ "ok": true, "mode": "local" }`; MongoDB mode pings the database and returns `503` if unavailable. |

## Authentication and password recovery

| Method and path | Access | Behavior and request fields |
| --- | --- | --- |
| `POST /api/admin-login` | Public, rate limited | Body: `email`, `password`. Returns an admin token on success. |
| `POST /api/restaurant-login` | Public, rate limited | Body: `restaurantId`, `password`. Returns an owner token and restaurant summary. |
| `POST /api/staff/:restaurantId/login` | Public, rate limited | Body: `identifier` or `staffId`, and `credential` or `pin`. Accepts active staff only; returns a staff token, public staff data, role, and assigned table IDs. |
| `POST /api/forgot-password` | Public, rate limited | Body: `email`. Requests an admin reset email. The response does not disclose whether the address belongs to an admin. |
| `POST /api/restaurant-forgot-password` | Public, rate limited | Body: `email`. Requests a restaurant reset email and returns a generic response. |
| `GET /api/verify-reset-token/:token` | Public, rate limited | Checks whether the token is unused and unexpired; returns account type and restaurant ID when applicable. |
| `POST /api/reset-password` | Public, rate limited | Body: `token`, `newPassword` (at least 6 characters). Reset links expire after 30 minutes and are single-use. |
| `POST /api/admin-change-password` | Public, rate limited | Body: `email`, `currentPassword`, `newPassword` (at least 6 characters). This route authenticates by current credentials, not a bearer token. |
| `POST /api/owner-change-password` | Matching owner or admin token | Body: `restaurantId`, `currentPassword`, `newPassword` (at least 6 characters). |
| `POST /api/owner-change-pin` | Matching owner or admin token | Body: `restaurantId`, `newPin` (exactly 4 digits). This is the restaurant-level PIN, distinct from staff credentials. |

Password reset email delivery depends on the Brevo configuration. There is no public admin-registration endpoint; the initial admin is provisioned by `scripts/provision-admin.js`.

## Restaurants and menus

| Method and path | Access | Behavior and request fields |
| --- | --- | --- |
| `GET /api/restaurants` | Public | Lists restaurants. Contact fields are included only for an admin token; unauthenticated callers receive a reduced set of fields. |
| `GET /api/restaurants/:id` | Public | Returns a reduced restaurant profile. The matching owner or an admin also receives contact fields. |
| `POST /api/restaurants` | Public, rate limited | Creates a restaurant. Required body fields: `name`, `owner`, `email`, `password`; optional: `phone`, `address`, `serviceMode` (`waiter` or `self_service`). Password must be at least 6 characters. Duplicate email returns `409`. Creates the restaurant as active with premium disabled and returns an owner token. |
| `PUT /api/restaurants/:id` | Matching owner or admin | Updates supplied profile fields. Only an admin may change boolean `isPremium`; `serviceMode` must be `waiter` or `self_service`. |
| `PATCH /api/restaurants/:id` | Matching owner or admin | Same handler and behavior as `PUT`. |
| `DELETE /api/restaurants/:id` | Matching owner or admin | Deletes the restaurant record. The handler does not implement a verified cascade of related data. |
| `GET /api/menu/:restaurantId` | Public | Returns public restaurant fields, menu `foods`, and `updated_at`. Optional query `table` is resolved against a table identifier, number, or name and must match exactly one table belonging to the restaurant. |
| `POST /api/menu/:restaurantId` | Owner, admin, or matching restaurant password | Body: `foods` (array), and optionally `password`. Replaces/upserts the restaurant's menu array. |

**Lifecycle limitation:** the current registration handler sets `status: "active"` immediately, and protected restaurant access does not implement the PDF's admin approval/suspension lifecycle. The target approval flow is not available through these routes.

## Orders

| Method and path | Access | Behavior and request fields |
| --- | --- | --- |
| `POST /api/order` | Public, rate limited | Guest order. Body: `restaurantId`, `order`. The server validates menu items, availability, quantities, and optional table ownership; it calculates prices and totals from the saved menu and creates the order as `pending`. Optional idempotency requires both `Idempotency-Key` and `X-Customer-Session` headers. |
| `GET /api/order/:restaurantId/:orderId` | Public | Returns a limited order view (`id`, `status`, `table`, `total`, `items`, timestamps) when both identifiers match. There is no customer authentication/session ownership check on this read. |
| `POST /api/orders/:restaurantId` | Matching owner or admin | Creates an operational order from the JSON body or `body.order`. This handler does not apply the guest-menu pricing normalization. |
| `GET /api/orders/:restaurantId` | Owner/admin; manager, waiter, or kitchen staff in that restaurant | Returns orders newest first. Waiter results are limited to assigned tables/waiter and omit completed, cancelled, and collected orders. |
| `PUT /api/orders/:restaurantId/:orderId` | Owner/admin; manager, waiter, or kitchen staff in that restaurant | Body: `status`. Staff role-specific checks apply. Waiter transitions currently use `pending → accepted/cancelled → cooking → ready → completed`; kitchen transitions use `pending → accepted → preparing → ready` in waiter mode, and `ready_for_collection` in self-service mode. Self-service owner/manager transitions also use the `pending → accepted → preparing → ready_for_collection → collected` sequence. |
| `PATCH /api/order/:orderId` | Owner of the order or admin | Body: `status`. Enforces the self-service transition sequence; waiter-mode owner/admin changes are not constrained by that state machine. |
| `DELETE /api/orders/:restaurantId/:orderId` | Owner of the order or admin | Deletes one order within the restaurant. |

**Workflow limitation:** the PDF calls for a single consistent status model including `pending`, `accepted`, `preparing`, `ready`, `collected`, `completed`, and `cancelled`. The current waiter, kitchen, self-service, and owner/admin paths do not yet share one consistent transition contract.

## Reviews, waiter calls, and reset requests

| Method and path | Access | Behavior and request fields |
| --- | --- | --- |
| `GET /api/reviews?restaurantId=...` | Public | Lists reviews for the required restaurant ID. Missing or blank `restaurantId` returns `400`; filtering recognizes both `restaurantId` and legacy `restaurant_id` records. |
| `POST /api/reviews` | Public, rate limited | Body: `restaurantId`, `rating` (integer 1–5); optional `message`, `comment`, `serviceMode`, `orderId`, `id`. |
| `DELETE /api/reviews/:restaurantId/:reviewId` | Matching owner or admin | Locates the review using both restaurant and review ID, then deletes using both its record ID and the matching legacy/current restaurant field. |
| `POST /api/waiter-calls/:restaurantId` | Public, rate limited | Body: `table`, `message`. Creates a pending call only when the restaurant uses waiter service. |
| `GET /api/waiter-calls/:restaurantId` | Owner/admin; waiter, kitchen, or manager staff in that restaurant | Lists that restaurant's calls. Stored fields include `table_number` and `created_at`. |
| `PUT /api/waiter-calls/:restaurantId/:callId` | Matching owner or admin | Body: `status`, limited to `assigned` or `resolved`. |
| `GET /api/reset-requests` | Admin | Lists reset requests. |
| `PUT /api/reset-requests/:id` | Admin | Updates status from the body or defaults it to `resolved`. |
| `DELETE /api/reset-requests/:id` | Admin | Deletes a reset request. |

**Security notes:** review reads now require a restaurant ID and filter legacy/current tenant field names; review deletion includes the tenant predicate in the final database operation. The public order lookup above remains unauthenticated and is not bound to the customer session; it exposes only a limited order view, but possession of the order ID is currently sufficient to read it.

## Tables and staff operations

| Method and path | Access | Behavior |
| --- | --- | --- |
| `GET /api/tables/:restaurantId` | Matching owner or admin | Lists restaurant tables. |
| `POST /api/tables/:restaurantId` | Matching owner or admin | Creates a table. Requires a name, positive table number, and capacity from 1–999; duplicate IDs/numbers are rejected. |
| `PUT /api/tables/:restaurantId/:itemId` | Matching owner or admin | Updates table name, number, capacity, and status. |
| `DELETE /api/tables/:restaurantId/:itemId` | Matching owner or admin | Deletes the matching restaurant table. |
| `GET /api/staff/:restaurantId/public` | Public, rate limited | Returns public staff fields for existing staff/attendance flows. |
| `GET /api/staff/:restaurantId/session` | Owner/admin; waiter, kitchen, or manager staff in that restaurant | Returns the current principal and, for staff, public profile and assigned tables. |
| `GET /api/staff/:restaurantId` | Owner/admin; manager staff in that restaurant | Lists staff with sensitive credential fields removed. |
| `GET /api/staff/:restaurantId/audit` | Owner/admin; manager staff in that restaurant | Lists the latest staff audit entries; query `limit` is clamped to 1–200 (default 50). |
| `POST /api/staff/:restaurantId` | Owner/admin; manager staff in that restaurant | Creates or updates a staff member (`member` object or body). New staff require a credential; PINs must be 6–12 digits, passwords at least 8 characters. Waiter table assignments are validated against restaurant tables. |
| `PATCH /api/staff/:restaurantId/:staffId/status` | Owner/admin; manager staff in that restaurant | Body: `status` (`Active` activates; other values set `Inactive`). Increments staff auth version. A manager cannot deactivate another manager. |
| `DELETE /api/staff/:restaurantId/:staffId` | Owner/admin; manager staff in that restaurant | Removes a staff member. A manager cannot remove another manager. |

New staff PINs are bcrypt-hashed. For backward compatibility, a plaintext legacy PIN is upgraded after successful login; this is a gradual migration, not proof that all old records have been migrated.

## Kitchen, inventory, campaigns, and payroll

| Method and path | Access | Behavior |
| --- | --- | --- |
| `GET /api/kitchen/:restaurantId`, `GET /api/inventory/:restaurantId`, `GET /api/campaigns/:restaurantId` | Matching owner or admin | Reads raw restaurant-scoped collection rows. |
| `POST /api/kitchen/:restaurantId`, `POST /api/inventory/:restaurantId`, `POST /api/campaigns/:restaurantId` | Matching owner or admin | Generic row upsert keyed by the compound `(restaurant_id, id)` conflict identity, so a caller-supplied ID in another restaurant does not overwrite that tenant's row. Accepts an `item` object or the body. These routes do not implement a complete kitchen, inventory, or campaign business workflow. |
| `DELETE /api/kitchen/:restaurantId/:itemId`, `DELETE /api/inventory/:restaurantId/:itemId`, `DELETE /api/campaigns/:restaurantId/:itemId` | Matching owner or admin | Deletes a row by ID and restaurant. |
| `GET /api/payroll/:restaurantId` | Matching owner or admin | Lists saved payroll entries. |
| `POST /api/payroll/:restaurantId` | Matching owner or admin | Creates/upserts an entry with `employeeId`, `month` (`YYYY-MM`), optional `bonus`, `deduction`, and `status` (`Pending` or `Paid`). This records the supplied adjustments/status; it does not calculate salary, net pay, taxes, or payment transactions. |

There is no dedicated `/api/staff/:restaurantId` generic CRUD handler separate from the staff-management routes above.

## Attendance

| Method and path | Access | Behavior and request fields |
| --- | --- | --- |
| `GET /api/attendance/:restaurantId` | Owner/admin; active manager staff in that restaurant | Lists restaurant attendance records newest first. |
| `GET /api/attendance/:restaurantId/today` | Owner/admin; active staff in that restaurant | Lists today's records; staff-token results are limited to the caller's own staff ID. Photos are removed from this response. |
| `POST /api/attendance/:restaurantId` | Active staff token for that restaurant only | Body: `action` (`check-in`, `check-out`, `break-start`, `break-end`, or `correction-request`); optional matching `staffId` and photo. Duplicate daily check-ins/check-outs are rejected. The server supplies timestamps and appends audit entries. |
| `PATCH /api/attendance/:restaurantId/:recordId` | Owner/admin; manager staff in that restaurant | Body action is `void` or `delete-photo`; optional `photoType` is `check-in` or `check-out`. |

The API stores optional submitted photo data; it does not perform biometric face/eye identity verification. QR attendance validation and a complete manager correction-approval workflow are not implemented as dedicated API features.

## Target capabilities not yet implemented as API features

The GooMenu master requirements are the target state. The following capabilities do not have a complete corresponding API implementation in the current route set:

- Restaurant registration approval/rejection, suspension enforcement, and platform lifecycle controls.
- Customer accounts, payments, delivery, and customer-session authentication for order-history reads.
- A unified order state machine, configurable kitchen/waiter routing, and WebSocket/server-sent-event delivery. Current screens use polling and browser/local notifications.
- Dedicated media/object-storage upload, structured menu-category/allergen management, and complete QR-code resource management.
- Owner review responses and moderation workflows. Review listing requires a restaurant ID and deletion is tenant-scoped in the current implementation.
- Real face/eye biometrics, QR-context attendance validation, manager correction approvals, and complete attendance reporting.
- Payroll calculations and payment processing; authoritative revenue/analytics aggregation and financial reports.
- Pagination/filters for large operational collections, admin/manager permission configuration, account recovery for staff, and general token revocation.
- Restaurant deletion that safely cleans up related records, production backup/restore workflows, and application monitoring/alerting endpoints beyond health.

These are planned or incomplete requirements, not available routes. Do not infer new endpoint paths from this list.
