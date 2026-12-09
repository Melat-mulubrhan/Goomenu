import assert from "node:assert/strict";
import crypto from "node:crypto";
import bcrypt from "bcrypt";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { once } from "node:events";
import { after, describe, test } from "node:test";
import { createPendingPayment } from "../../server/paymentService.js";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "menunova-api-"));
const dbPath = path.join(dir, "db.json");
process.env.USE_LOCAL_DB = "true";
process.env.LOCAL_DB_PATH = dbPath;
process.env.STAFF_STORE_PATH = path.join(dir, "staff-store.json");
process.env.AUTH_SECRET = "integration-test-secret-integration";
process.env.BREVO_API_KEY = "";
process.env.BREVO_SENDER_EMAIL = "";
process.env.RATE_LIMIT_DISABLED = "true";
process.env.RATE_LIMIT_MAX = "30";
process.env.FRONTEND_URL = "http://localhost:1576";

const { createApp } = await import("../../server/index.js");
const { db } = await import("../../server/db.js");
const { signToken } = await import("../../server/security.js");
const app = createApp();
const server = app.listen(0, "127.0.0.1");
await once(server, "listening");
const base = `http://127.0.0.1:${server.address().port}`;
const demoId = "11111111-1111-4111-8111-111111111111";

after(() => server.close());

async function api(pathname, options = {}) {
  const response = await fetch(`${base}${pathname}`, options);
  const text = await response.text();
  let body;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  return { response, body };
}

function auth(token, extra = {}) {
  return { ...extra, Authorization: `Bearer ${token}` };
}

async function withEmailCapture(callback, { status = 201, responseBody = null } = {}) {
  const originalFetch = globalThis.fetch;
  const originalApiKey = process.env.BREVO_API_KEY;
  const originalSenderEmail = process.env.BREVO_SENDER_EMAIL;
  const emails = [];
  process.env.BREVO_API_KEY = "integration-test-key";
  process.env.BREVO_SENDER_EMAIL = "noreply@example.com";
  globalThis.fetch = async (input, options) => {
    if (String(input) === "https://api.brevo.com/v3/smtp/email") {
      emails.push(JSON.parse(options.body));
      return new Response(responseBody, { status });
    }
    return originalFetch(input, options);
  };
  try {
    return await callback(emails);
  } finally {
    globalThis.fetch = originalFetch;
    process.env.BREVO_API_KEY = originalApiKey;
    process.env.BREVO_SENDER_EMAIL = originalSenderEmail;
  }
}

function resetTokenFromEmail(email) {
  const match = email.htmlContent.match(/href="[^"]*\/reset-password\/([a-f0-9]{64})"/);
  assert.ok(match, "email contains a 32-byte reset token");
  return match[1];
}

describe("MenuNova API", { concurrency: 1 }, () => {
  test("health reports the local database and security headers", async () => {
    const { response, body } = await api("/api/health");
    assert.equal(response.status, 200);
    assert.deepEqual(body, { ok: true, mode: "local" });
    assert.equal(response.headers.get("x-content-type-options"), "nosniff");
    assert.equal(response.headers.get("x-frame-options"), "DENY");
    assert.equal(response.headers.get("x-powered-by"), null);
  });

  test("unknown API routes return a JSON 404 response", async () => {
    const result = await api("/api/restaurant-forgot-password-typo");
    assert.equal(result.response.status, 404);
    assert.match(result.response.headers.get("content-type"), /application\/json/);
    assert.deepEqual(result.body, { success: false, message: "API endpoint not found." });
  });

  test("attendance routes are mounted at the frontend's documented paths", async () => {
    const invalidLogin = await api(`/api/staff/${demoId}/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    assert.equal(invalidLogin.response.status, 400);

    const unauthenticatedToday = await api(`/api/attendance/${demoId}/today`);
    assert.equal(unauthenticatedToday.response.status, 401);

    const unauthenticatedCheckIn = await api(`/api/attendance/${demoId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "check-in" }),
    });
    assert.equal(unauthenticatedCheckIn.response.status, 401);

    const missingAttendanceRoute = await api(`/api/attendance/${demoId}/unknown`);
    assert.equal(missingAttendanceRoute.response.status, 404);
    assert.deepEqual(missingAttendanceRoute.body, {
      success: false,
      message: "API endpoint not found.",
    });
  });

  test("forgot-password validates email and reports missing email configuration as JSON", async () => {
    const invalid = await api("/api/restaurant-forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "not-an-email" }),
    });
    assert.equal(invalid.response.status, 400);
    assert.match(invalid.response.headers.get("content-type"), /application\/json/);
    assert.equal(invalid.body.success, false);

    const previousKey = process.env.BREVO_API_KEY;
    const previousSender = process.env.BREVO_SENDER_EMAIL;
    process.env.BREVO_API_KEY = "";
    process.env.BREVO_SENDER_EMAIL = "";
    try {
      const missingConfig = await api("/api/restaurant-forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "owner@menunova.local" }),
      });
      assert.equal(missingConfig.response.status, 503);
      assert.match(missingConfig.response.headers.get("content-type"), /application\/json/);
      assert.deepEqual(missingConfig.body.missingConfig, ["BREVO_API_KEY", "BREVO_SENDER_EMAIL"]);
      assert.match(missingConfig.body.message, /BREVO_API_KEY, BREVO_SENDER_EMAIL/);
    } finally {
      process.env.BREVO_API_KEY = previousKey;
      process.env.BREVO_SENDER_EMAIL = previousSender;
    }
  });

  test("admin login rejects bad credentials without internal fields", async () => {
    const missing = await api("/api/admin-login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "melhadiya10@gmail.com" }),
    });
    assert.equal(missing.response.status, 400);
    assert.match(missing.response.headers.get("content-type"), /application\/json/);
    assert.deepEqual(missing.body, { success: false, message: "Email and password required." });

    const wrong = await api("/api/admin-login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "nobody@example.com", password: "wrong-password" }),
    });
    assert.equal(wrong.response.status, 401);
    assert.match(wrong.response.headers.get("content-type"), /application\/json/);
    assert.equal(wrong.body.success, false);
    assert.equal(wrong.body.debug, undefined);
    assert.equal(wrong.body.code, undefined);
    assert.equal(wrong.body.hint, undefined);
  });

  test("admin login returns a bearer token", async () => {
    const { response, body } = await api("/api/admin-login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "melhadiya10@gmail.com", password: "menunova123" }),
    });
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type"), /application\/json/);
    assert.equal(body.success, true);
    assert.equal(typeof body.token, "string");
    assert.equal(body.admin.password_hash, undefined);
  });

  test("owner login and public restaurant fields", async () => {
    const login = await api("/api/restaurant-login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ restaurantId: demoId, password: "owner1234" }),
    });
    assert.equal(login.response.status, 200);
    assert.equal(typeof login.body.token, "string");
    assert.equal(login.body.restaurant.password, undefined);
    assert.equal(login.body.restaurant.pin, undefined);

    const ownerList = await api("/api/restaurants", { headers: auth(login.body.token) });
    assert.equal(ownerList.response.status, 200);
    assert.deepEqual(ownerList.body.restaurants.map((restaurant) => restaurant.id), [demoId]);

    const pub = await api("/api/restaurants");
    assert.equal(pub.body.restaurants[0].email, undefined);
    assert.equal(pub.body.restaurants[0].password, undefined);

    const admin = await api("/api/admin-login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "melhadiya10@gmail.com", password: "menunova123" }),
    });
    const listed = await api("/api/restaurants", { headers: auth(admin.body.token) });
    assert.equal(listed.body.restaurants.some((row) => row.email === "owner@menunova.local"), true);
  });

  test("owners can update restaurant profiles and reload the saved values", async () => {
    const created = await api("/api/restaurants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Profile Before Update",
        owner: "Profile Test Owner",
        email: "profile-before@example.com",
        phone: "+1 202 555 0142",
        password: "profile-test-pass",
      }),
    });
    assert.equal(created.response.status, 200);

    const restaurantId = created.body.restaurant.id;
    const headers = auth(created.body.token, { "Content-Type": "application/json" });
    const updated = await api(`/api/restaurants/${restaurantId}`, {
      method: "PATCH",
      headers,
      body: JSON.stringify({
        name: "Profile After Update",
        email: "PROFILE-AFTER@EXAMPLE.COM",
        phone: "+1 (202) 555-0199",
      }),
    });
    assert.equal(updated.response.status, 200);
    assert.equal(updated.body.success, true);
    assert.equal(updated.body.restaurant.name, "Profile After Update");
    assert.equal(updated.body.restaurant.email, "profile-after@example.com");
    assert.equal(updated.body.restaurant.phone, "+1 (202) 555-0199");

    const reloaded = await api(`/api/restaurants/${restaurantId}`, {
      headers: auth(created.body.token),
    });
    assert.equal(reloaded.response.status, 200);
    assert.equal(reloaded.body.name, "Profile After Update");
    assert.equal(reloaded.body.email, "profile-after@example.com");
    assert.equal(reloaded.body.phone, "+1 (202) 555-0199");
  });

  test("restaurant profile updates reject invalid name, email, and phone values", async () => {
    const created = await api("/api/restaurants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Profile Validation Cafe",
        owner: "Profile Validation Owner",
        email: "profile-validation@example.com",
        password: "profile-validation-pass",
      }),
    });
    assert.equal(created.response.status, 200);

    const headers = auth(created.body.token, { "Content-Type": "application/json" });
    const invalidUpdates = [
      { name: "   " },
      { name: 42 },
      { email: "not-an-email" },
      { email: null },
      { phone: "not a phone" },
      { phone: "+1234567890123456" },
    ];
    for (const profile of invalidUpdates) {
      const response = await api(`/api/restaurants/${created.body.restaurant.id}`, {
        method: "PATCH",
        headers,
        body: JSON.stringify(profile),
      });
      assert.equal(response.response.status, 400, JSON.stringify(profile));
      assert.equal(response.body.success, false);
    }

    const unchanged = await api(`/api/restaurants/${created.body.restaurant.id}`, {
      headers: auth(created.body.token),
    });
    assert.equal(unchanged.body.name, "Profile Validation Cafe");
    assert.equal(unchanged.body.email, "profile-validation@example.com");
  });

  test("restaurant profile updates require authentication and enforce tenant ownership", async () => {
    const register = async (name, email) => api("/api/restaurants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, owner: `${name} Owner`, email, password: "tenant-profile-pass" }),
    });
    const restaurantA = await register("Profile Tenant A", "profile-tenant-a@example.com");
    const restaurantB = await register("Profile Tenant B", "profile-tenant-b@example.com");
    assert.equal(restaurantA.response.status, 200);
    assert.equal(restaurantB.response.status, 200);

    const restaurantAId = restaurantA.body.restaurant.id;
    const update = {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Unauthorized Profile Change" }),
    };
    const unauthenticated = await api(`/api/restaurants/${restaurantAId}`, update);
    assert.equal(unauthenticated.response.status, 401);

    const crossRestaurant = await api(`/api/restaurants/${restaurantAId}`, {
      ...update,
      headers: auth(restaurantB.body.token, { "Content-Type": "application/json" }),
    });
    assert.equal(crossRestaurant.response.status, 403);

    const unchanged = await api(`/api/restaurants/${restaurantAId}`, {
      headers: auth(restaurantA.body.token),
    });
    assert.equal(unchanged.body.name, "Profile Tenant A");
  });

  test("protected owner API rejects invalid and expired bearer tokens", async () => {
    const expiredToken = signToken({ role: "owner", sub: demoId }, -10);
    for (const token of ["invalid-owner-token", expiredToken]) {
      const { response, body } = await api(`/api/orders/${demoId}`, {
        headers: auth(token),
      });
      assert.equal(response.status, 401);
      assert.equal(body.message, "Authentication required.");
    }
  });

  test("menu writes require a password or the owner token", async () => {
    const read = await api(`/api/menu/${demoId}`);
    assert.equal(read.response.status, 200);
    assert.ok(Array.isArray(read.body.foods));

    const denied = await api(`/api/menu/${demoId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ foods: [{ name: "Denied" }] }),
    });
    assert.equal(denied.response.status, 401);

    const withPassword = await api(`/api/menu/${demoId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ foods: [{ name: "Kitfo", price: 250 }], password: "owner1234" }),
    });
    assert.equal(withPassword.response.status, 200);

    const owner = await api("/api/restaurant-login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ restaurantId: demoId, password: "owner1234" }),
    });
    const withToken = await api(`/api/menu/${demoId}`, {
      method: "POST",
      headers: auth(owner.body.token, { "Content-Type": "application/json" }),
      body: JSON.stringify({ foods: [{ name: "Tibs", price: 300 }] }),
    });
    assert.equal(withToken.response.status, 200);

    const again = await api(`/api/menu/${demoId}`);
    assert.equal(again.body.foods[0].name, "Tibs");
  });

  test("menu categories persist, rename and delete safely, and sync to customer menus", async () => {
    const created = await api("/api/restaurants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Category Lifecycle Cafe",
        owner: "Category Test Owner",
        email: "category-lifecycle@example.com",
        password: "category-test-pass",
      }),
    });
    assert.equal(created.response.status, 200);
    const restaurantId = created.body.restaurant.id;
    const ownerHeaders = auth(created.body.token, { "Content-Type": "application/json" });

    const addDrinks = await api(`/api/menu/${restaurantId}/categories`, {
      method: "POST",
      headers: ownerHeaders,
      body: JSON.stringify({ name: "Drinks" }),
    });
    assert.equal(addDrinks.response.status, 201);
    const addMains = await api(`/api/menu/${restaurantId}/categories`, {
      method: "POST",
      headers: ownerHeaders,
      body: JSON.stringify({ name: "Mains" }),
    });
    assert.equal(addMains.response.status, 201);
    const addEmptyCategory = await api(`/api/menu/${restaurantId}/categories`, {
      method: "POST",
      headers: ownerHeaders,
      body: JSON.stringify({ name: "Seasonal" }),
    });
    assert.equal(addEmptyCategory.response.status, 201);

    const emptyCustomerMenu = await api(`/api/menu/${restaurantId}`);
    assert.deepEqual(emptyCustomerMenu.body.categories, ["Drinks", "Mains", "Seasonal"]);
    assert.deepEqual(emptyCustomerMenu.body.foods, []);

    const duplicate = await api(`/api/menu/${restaurantId}/categories`, {
      method: "POST",
      headers: ownerHeaders,
      body: JSON.stringify({ name: "drinks" }),
    });
    assert.equal(duplicate.response.status, 409);
    const reservedName = await api(`/api/menu/${restaurantId}/categories`, {
      method: "POST",
      headers: ownerHeaders,
      body: JSON.stringify({ name: "Uncategorized" }),
    });
    assert.equal(reservedName.response.status, 400);

    const initialFoods = [
      { id: "category-water", name: "Water", price: 10, category: "Drinks" },
      { id: "category-rice", name: "Rice", price: 25, category: "Mains" },
      { id: "category-special", name: "Special", price: 30, category: "" },
    ];
    const assigned = await api(`/api/menu/${restaurantId}`, {
      method: "POST",
      headers: ownerHeaders,
      body: JSON.stringify({
        foods: initialFoods,
        categories: ["Drinks", "Mains", "Seasonal"],
      }),
    });
    assert.equal(assigned.response.status, 200);

    const movedFoods = initialFoods.map((food) =>
      food.id === "category-rice" ? { ...food, category: "Drinks" } : food
    );
    const moved = await api(`/api/menu/${restaurantId}`, {
      method: "POST",
      headers: ownerHeaders,
      body: JSON.stringify({ foods: movedFoods, categories: ["Drinks", "Mains", "Seasonal"] }),
    });
    assert.equal(moved.response.status, 200);

    const assignedToMains = movedFoods.map((food) =>
      food.id === "category-special" ? { ...food, category: "Mains" } : food
    );
    const assignedAgain = await api(`/api/menu/${restaurantId}`, {
      method: "POST",
      headers: ownerHeaders,
      body: JSON.stringify({ foods: assignedToMains, categories: ["Drinks", "Mains", "Seasonal"] }),
    });
    assert.equal(assignedAgain.response.status, 200);

    const renamed = await api(`/api/menu/${restaurantId}/categories`, {
      method: "PATCH",
      headers: ownerHeaders,
      body: JSON.stringify({ oldName: "Drinks", name: "Beverages" }),
    });
    assert.equal(renamed.response.status, 200);
    assert.deepEqual(renamed.body.categories, ["Beverages", "Mains", "Seasonal"]);
    assert.equal(renamed.body.foods.length, 3);
    assert.equal(renamed.body.foods.find((food) => food.id === "category-water").category, "Beverages");
    assert.equal(renamed.body.foods.find((food) => food.id === "category-rice").category, "Beverages");

    const deleted = await api(`/api/menu/${restaurantId}/categories`, {
      method: "DELETE",
      headers: ownerHeaders,
      body: JSON.stringify({ name: "Mains" }),
    });
    assert.equal(deleted.response.status, 200);
    assert.equal(deleted.body.foods.length, 3);
    assert.equal(deleted.body.foods.find((food) => food.id === "category-rice").category, "Beverages");
    assert.equal(deleted.body.foods.find((food) => food.id === "category-special").category, "");

    const customerMenu = await api(`/api/menu/${restaurantId}`);
    assert.deepEqual(customerMenu.body.categories, ["Beverages", "Seasonal"]);
    assert.equal(customerMenu.body.foods.length, 3);
    assert.equal(customerMenu.body.foods.find((food) => food.id === "category-rice").category, "Beverages");
    assert.equal(customerMenu.body.foods.find((food) => food.id === "category-special").category, "");

    const deletedEmpty = await api(`/api/menu/${restaurantId}/categories`, {
      method: "DELETE",
      headers: ownerHeaders,
      body: JSON.stringify({ name: "Seasonal" }),
    });
    assert.equal(deletedEmpty.response.status, 200);
    assert.deepEqual(deletedEmpty.body.categories, ["Beverages"]);
    assert.equal(deletedEmpty.body.foods.length, 3);
  });

  test("all category operations require the owner and reject cross-restaurant access", async () => {
    const register = async (name, email) => api("/api/restaurants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, owner: `${name} Owner`, email, password: "category-tenant-pass" }),
    });
    const restaurantA = await register("Category Tenant A", "category-tenant-a@example.com");
    const restaurantB = await register("Category Tenant B", "category-tenant-b@example.com");
    assert.equal(restaurantA.response.status, 200);
    assert.equal(restaurantB.response.status, 200);
    const restaurantId = restaurantA.body.restaurant.id;
    const ownerAHeaders = auth(restaurantA.body.token, { "Content-Type": "application/json" });
    const ownerBHeaders = auth(restaurantB.body.token, { "Content-Type": "application/json" });
    const categoryUrl = `/api/menu/${restaurantId}/categories`;

    const created = await api(categoryUrl, {
      method: "POST",
      headers: ownerAHeaders,
      body: JSON.stringify({ name: "Private Category" }),
    });
    assert.equal(created.response.status, 201);
    const menuWrite = {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        foods: [{ id: "private-category-food", name: "Private Food", price: 10, category: "Private Category" }],
        categories: ["Private Category"],
      }),
    };

    const unauthenticatedCreate = await api(categoryUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Unauthorized Category" }),
    });
    assert.equal(unauthenticatedCreate.response.status, 401);
    const crossRestaurantCreate = await api(categoryUrl, {
      method: "POST",
      headers: ownerBHeaders,
      body: JSON.stringify({ name: "Foreign Category" }),
    });
    assert.equal(crossRestaurantCreate.response.status, 403);

    const crossRestaurantRename = await api(categoryUrl, {
      method: "PATCH",
      headers: ownerBHeaders,
      body: JSON.stringify({ oldName: "Private Category", name: "Foreign Name" }),
    });
    assert.equal(crossRestaurantRename.response.status, 403);
    const crossRestaurantDelete = await api(categoryUrl, {
      method: "DELETE",
      headers: ownerBHeaders,
      body: JSON.stringify({ name: "Private Category" }),
    });
    assert.equal(crossRestaurantDelete.response.status, 403);
    const crossRestaurantAssignment = await api(`/api/menu/${restaurantId}`, {
      ...menuWrite,
      headers: ownerBHeaders,
    });
    assert.equal(crossRestaurantAssignment.response.status, 403);
    const unauthenticatedAssignment = await api(`/api/menu/${restaurantId}`, menuWrite);
    assert.equal(unauthenticatedAssignment.response.status, 401);

    const ownerMenu = await api(`/api/menu/${restaurantId}`, { headers: auth(restaurantA.body.token) });
    assert.deepEqual(ownerMenu.body.categories, ["Private Category"]);
    assert.deepEqual(ownerMenu.body.foods, []);
  });

  test("tables can be added, edited, reloaded, and deleted for their restaurant", async () => {
    const owner = await api("/api/restaurant-login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ restaurantId: demoId, password: "owner1234" }),
    });
    const headers = auth(owner.body.token, { "Content-Type": "application/json" });
    const table = {
      id: "table-integration-check",
      table_number: 91,
      name: "Table 91",
      status: "Available",
      capacity: 4,
    };

    const created = await api(`/api/tables/${demoId}`, {
      method: "POST",
      headers,
      body: JSON.stringify(table),
    });
    assert.equal(created.response.status, 201);
    assert.equal(created.body.success, true);
    assert.equal(created.body.item.id, table.id);
    assert.equal(created.body.item.table_number, table.table_number);
    const tableMenu = await api(`/api/menu/${demoId}?table=${table.table_number}`);
    assert.equal(tableMenu.response.status, 200);
    assert.deepEqual(tableMenu.body.table, {
      id: table.id,
      name: table.name,
      tableNumber: table.table_number,
    });
    const tableIdMenu = await api(`/api/menu/${demoId}?table=${encodeURIComponent(table.id)}`);
    assert.equal(tableIdMenu.response.status, 200);
    assert.deepEqual(tableIdMenu.body.table, {
      id: table.id,
      name: table.name,
      tableNumber: table.table_number,
    });
    const missingTableMenu = await api(`/api/menu/${demoId}?table=missing-table`);
    assert.equal(missingTableMenu.response.status, 404);

    const secondTable = {
      ...table,
      id: "table-integration-check-2",
      table_number: 92,
      name: "Table 92",
    };
    const secondCreated = await api(`/api/tables/${demoId}`, {
      method: "POST",
      headers,
      body: JSON.stringify(secondTable),
    });
    assert.equal(secondCreated.response.status, 201);
    assert.equal(secondCreated.body.item.table_number, secondTable.table_number);

    const loaded = await api(`/api/tables/${demoId}`, { headers });
    assert.equal(loaded.response.status, 200);
    assert.equal(loaded.body.filter((item) => item.id === table.id).length, 1);
    assert.equal(loaded.body.filter((item) => item.id === secondTable.id).length, 1);

    const duplicateNumber = await api(`/api/tables/${demoId}`, {
      method: "POST",
      headers,
      body: JSON.stringify({ ...table, id: "duplicate-table-number", name: "Another table" }),
    });
    assert.equal(duplicateNumber.response.status, 409);
    assert.equal(duplicateNumber.body.reason, "duplicate_table_number");
    assert.match(duplicateNumber.body.message, /91.*this restaurant/i);

    const duplicateId = await api(`/api/tables/${demoId}`, {
      method: "POST",
      headers,
      body: JSON.stringify(table),
    });
    assert.equal(duplicateId.response.status, 409);
    assert.equal(duplicateId.body.reason, "duplicate_table_id");

    const otherOwner = await api("/api/restaurants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Other Table Test Cafe",
        owner: "Other Owner",
        email: "other-table-test@example.com",
        password: "other-table-pass",
      }),
    });
    assert.equal(otherOwner.response.status, 200);
    const sameNumberOtherRestaurant = await api(`/api/tables/${otherOwner.body.restaurant.id}`, {
      method: "POST",
      headers: auth(otherOwner.body.token, { "Content-Type": "application/json" }),
      body: JSON.stringify({ ...table, id: "other-restaurant-table-91" }),
    });
    assert.equal(sameNumberOtherRestaurant.response.status, 201);
    const foreignTableMenu = await api(
      `/api/menu/${demoId}?table=${encodeURIComponent("other-restaurant-table-91")}`
    );
    assert.equal(foreignTableMenu.response.status, 404);
    const otherTables = await api(`/api/tables/${otherOwner.body.restaurant.id}`, {
      headers: auth(otherOwner.body.token),
    });
    assert.equal(otherTables.response.status, 200);
    assert.deepEqual(otherTables.body.map((item) => item.id), ["other-restaurant-table-91"]);

    const invalidNumber = await api(`/api/tables/${demoId}`, {
      method: "POST",
      headers,
      body: JSON.stringify({ ...table, id: "invalid-table-number", table_number: 0 }),
    });
    assert.equal(invalidNumber.response.status, 400);

    const edited = await api(`/api/tables/${demoId}/${table.id}`, {
      method: "PUT",
      headers,
      body: JSON.stringify({ ...table, table_number: 93, name: "Table 93", status: "Reserved" }),
    });
    assert.equal(edited.body.success, true);
    const reloaded = await api(`/api/tables/${demoId}`, { headers });
    assert.equal(reloaded.body.find((item) => item.id === table.id).status, "Reserved");
    assert.equal(reloaded.body.find((item) => item.id === table.id).table_number, 93);
    const retiredTableQr = await api(`/api/menu/${demoId}?table=91`);
    assert.equal(retiredTableQr.response.status, 404);
    const currentTableQr = await api(`/api/menu/${demoId}?table=93`);
    assert.equal(currentTableQr.response.status, 200);

    const removedSecond = await api(`/api/tables/${demoId}/${secondTable.id}`, {
      method: "DELETE",
      headers,
    });
    assert.equal(removedSecond.response.status, 200);
    const removed = await api(`/api/tables/${demoId}/${table.id}`, {
      method: "DELETE",
      headers,
    });
    assert.equal(removed.response.status, 200);
    const afterDelete = await api(`/api/tables/${demoId}`, { headers });
    assert.equal(afterDelete.body.some((item) => item.id === table.id), false);
  });

  test("customers can place orders, and only the owner can list or change them", async () => {
    await db.from("menus").upsert({
      restaurant_id: demoId,
      foods: [{ id: "order-test-tibs", name: "Tibs", price: 300 }],
    }, { onConflict: "restaurant_id" });
    await db.from("tables").insert({
      id: "order-test-table-4",
      restaurant_id: demoId,
      table_number: 4,
      name: "Table 4",
      capacity: 4,
    });
    const created = await api("/api/order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        restaurantId: demoId,
        order: { table: "4", items: [{ name: "Tibs", price: 300 }] },
      }),
    });
    assert.equal(created.response.status, 200);
    const orderId = created.body.orderId;

    const hidden = await api(`/api/orders/${demoId}`);
    assert.equal(hidden.response.status, 401);

    const owner = await api("/api/restaurant-login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ restaurantId: demoId, password: "owner1234" }),
    });
    const listed = await api(`/api/orders/${demoId}`, { headers: auth(owner.body.token) });
    assert.equal(listed.response.status, 200);
    assert.equal(listed.body.some((order) => order.id === orderId), true);
    const listedOrder = listed.body.find((order) => order.id === orderId);
    assert.equal(listedOrder.items[0].name, "Tibs");
    assert.equal(listedOrder.items[0].quantity, 1);
    assert.equal(listedOrder.items[0].price, 300);
    assert.equal(listedOrder.total, 300);
    assert.equal(listedOrder.table, "4");
    assert.ok(listedOrder.created_at);

    const blocked = await api(`/api/orders/${demoId}/${orderId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "preparing" }),
    });
    assert.equal(blocked.response.status, 401);

    const accepted = await api(`/api/orders/${demoId}/${orderId}`, {
      method: "PUT",
      headers: auth(owner.body.token, { "Content-Type": "application/json" }),
      body: JSON.stringify({ status: "accepted" }),
    });
    assert.equal(accepted.response.status, 200);
    const updated = await api(`/api/orders/${demoId}/${orderId}`, {
      method: "PUT",
      headers: auth(owner.body.token, { "Content-Type": "application/json" }),
      body: JSON.stringify({ status: "preparing" }),
    });
    assert.equal(updated.response.status, 200);
    const refreshedOrders = await api(`/api/orders/${demoId}`, { headers: auth(owner.body.token) });
    assert.equal(refreshedOrders.body.find((order) => order.id === orderId).status, "preparing");

    const invalidStatus = await api(`/api/orders/${demoId}/${orderId}`, {
      method: "PUT",
      headers: auth(owner.body.token, { "Content-Type": "application/json" }),
      body: JSON.stringify({ status: "in_transit" }),
    });
    assert.equal(invalidStatus.response.status, 400);
    const persistedOrder = await api(`/api/order/${demoId}/${orderId}`);
    assert.equal(persistedOrder.body.order.status, "preparing");

    const removed = await api(`/api/orders/${demoId}/${orderId}`, {
      method: "DELETE",
      headers: auth(owner.body.token),
    });
    assert.equal(removed.response.status, 200);
    await db.from("tables").delete().eq("id", "order-test-table-4");
  });

  test("cash payments are tenant-scoped, role-authorized, and accrue one commission", async () => {
    const createRestaurant = async (name, email) => api("/api/restaurants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, owner: `${name} Owner`, email, password: "cash-payment-pass" }),
    });
    const restaurantA = await createRestaurant("Cash Payment Cafe A", "cash-payment-a@example.com");
    const restaurantB = await createRestaurant("Cash Payment Cafe B", "cash-payment-b@example.com");
    assert.equal(restaurantA.response.status, 200);
    assert.equal(restaurantB.response.status, 200);
    const restaurantId = restaurantA.body.restaurant.id;
    const tableId = `cash-payment-table-${crypto.randomUUID()}`;
    const otherTableId = `cash-payment-other-table-${crypto.randomUUID()}`;
    const staffMembers = [
      { id: `manager-${crypto.randomUUID()}`, name: "Payment Manager", role: "Manager", pin: "612341" },
      { id: `waiter-${crypto.randomUUID()}`, name: "Payment Waiter", role: "Waiter", pin: "612342", assigned_table_ids: [tableId] },
      { id: `kitchen-${crypto.randomUUID()}`, name: "Payment Kitchen", role: "Kitchen Staff", pin: "612343" },
    ];
    await db.from("menus").upsert({
      restaurant_id: restaurantId,
      foods: [{ id: "cash-payment-item", name: "Payment Test Meal", price: 100 }],
    }, { onConflict: "restaurant_id" });
    await db.from("tables").insert({
      id: tableId,
      restaurant_id: restaurantId,
      table_number: 71,
      name: "Payment Table 71",
    });
    await db.from("tables").insert({
      id: otherTableId,
      restaurant_id: restaurantId,
      table_number: 72,
      name: "Payment Table 72",
    });

    try {
      for (const member of staffMembers) {
        const saved = await api(`/api/staff/${restaurantId}`, {
          method: "POST",
          headers: auth(restaurantA.body.token, { "Content-Type": "application/json" }),
          body: JSON.stringify({ member }),
        });
        assert.equal(saved.response.status, 200);
      }
      const login = async (member) => api(`/api/staff/${restaurantId}/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ staffId: member.id, pin: member.pin }),
      });
      const manager = await login(staffMembers[0]);
      const waiter = await login(staffMembers[1]);
      const kitchen = await login(staffMembers[2]);
      for (const loginResult of [manager, waiter, kitchen]) assert.equal(loginResult.response.status, 200);

      const placeCashOrder = async (table = "71") => {
        const result = await api("/api/order", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            restaurantId,
            order: { table, paymentMethod: "cash", items: [{ id: "cash-payment-item", qty: 1 }] },
          }),
        });
        assert.equal(result.response.status, 200);
        assert.equal(result.body.order.payment.status, "pending");
        assert.equal(result.body.order.payment.amount, 100);
        assert.equal(result.body.order.payment.currency, "ETB");
        return result.body.orderId;
      };
      const confirmCash = (targetRestaurantId, orderId, token) => api(
        `/api/payments/${targetRestaurantId}/${orderId}/confirm-cash`,
        { method: "POST", ...(token ? { headers: auth(token) } : {}) }
      );

      const ownerOrderId = await placeCashOrder();
      assert.equal((await confirmCash(restaurantId, ownerOrderId)).response.status, 401);
      assert.equal((await confirmCash(restaurantId, ownerOrderId, restaurantB.body.token)).response.status, 403);
      const adminToken = signToken({ role: "admin", sub: "test-platform-admin" });
      assert.equal((await confirmCash(restaurantId, ownerOrderId, adminToken)).response.status, 403);
      assert.equal((await confirmCash(restaurantId, ownerOrderId, kitchen.body.token)).response.status, 403);

      const ownerConfirmed = await confirmCash(restaurantId, ownerOrderId, restaurantA.body.token);
      assert.equal(ownerConfirmed.response.status, 200);
      assert.equal(ownerConfirmed.body.payment.status, "paid");
      assert.equal(ownerConfirmed.body.payment.commission.amount, 5.5);
      assert.equal(ownerConfirmed.body.payment.commission.status, "accrued");
      assert.deepEqual(ownerConfirmed.body.payment.confirmedBy, {
        id: restaurantId,
        role: "owner",
        name: "Restaurant owner",
      });
      assert.equal((await confirmCash(restaurantId, ownerOrderId, restaurantA.body.token)).response.status, 409);

      const managerOrderId = await placeCashOrder();
      const managerConfirmed = await confirmCash(restaurantId, managerOrderId, manager.body.token);
      assert.equal(managerConfirmed.response.status, 200);
      assert.equal(managerConfirmed.body.payment.status, "paid");

      const waiterOrderId = await placeCashOrder();
      const waiterConfirmed = await confirmCash(restaurantId, waiterOrderId, waiter.body.token);
      assert.equal(waiterConfirmed.response.status, 200);
      assert.equal(waiterConfirmed.body.payment.status, "paid");

      const outsiderOrderId = await placeCashOrder("72");
      assert.equal((await confirmCash(restaurantId, outsiderOrderId, waiter.body.token)).response.status, 403);

      const orderStillPending = await api(`/api/order/${restaurantId}/${ownerOrderId}`);
      assert.equal(orderStillPending.body.order.status, "pending");
      assert.equal(orderStillPending.body.order.payment.status, "paid");
      assert.equal(orderStillPending.body.order.payment.confirmedBy, undefined);
      const commissions = await db.from("commission_records").select("*").eq("payment_id", ownerConfirmed.body.payment.id);
      assert.equal(commissions.data.length, 1);
      assert.equal(commissions.data[0].amount, 5.5);
      assert.equal(commissions.data[0].net_amount, 5.5);

      const refundHeaders = auth(restaurantA.body.token, {
        "Content-Type": "application/json",
        "Idempotency-Key": "cash-refund-reference-001",
      });
      const refund = await api(`/api/payments/${restaurantId}/${ownerOrderId}/refund`, {
        method: "POST",
        headers: refundHeaders,
        body: JSON.stringify({ reason: "Customer returned the order." }),
      });
      assert.equal(refund.response.status, 200);
      assert.equal(refund.body.payment.status, "refunded");
      assert.equal(refund.body.payment.commission.status, "reversed");
      assert.equal(refund.body.payment.commission.netAmount, 0);
      const refreshedCommission = await db.from("commission_records").select("*")
        .eq("payment_id", ownerConfirmed.body.payment.id)
        .single();
      assert.equal(refreshedCommission.data.status, "reversed");
      assert.equal(refreshedCommission.data.net_amount, 0);
      const duplicateRefund = await api(`/api/payments/${restaurantId}/${ownerOrderId}/refund`, {
        method: "POST",
        headers: refundHeaders,
        body: JSON.stringify({ reason: "Duplicate return." }),
      });
      assert.equal(duplicateRefund.response.status, 409);
    } finally {
      await db.from("orders_new").delete().eq("restaurant_id", restaurantId);
      await db.from("payment_records").delete().eq("restaurant_id", restaurantId);
      await db.from("commission_records").delete().eq("restaurant_id", restaurantId);
      await db.from("tables").delete().eq("id", tableId);
      await db.from("tables").delete().eq("id", otherTableId);
      await db.from("staff").delete().eq("restaurant_id", restaurantId);
      await db.from("menus").delete().eq("restaurant_id", restaurantId);
      await db.from("restaurants").delete().eq("id", restaurantId);
      await db.from("restaurants").delete().eq("id", restaurantB.body.restaurant.id);
    }
  });

  test("online orders stay pending until server verification and reject cash confirmation", async () => {
    const created = await api("/api/restaurants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Online Payment Foundation Cafe",
        owner: "Online Payment Owner",
        email: "online-payment-foundation@example.com",
        password: "online-payment-pass",
      }),
    });
    assert.equal(created.response.status, 200);
    const restaurantId = created.body.restaurant.id;
    await db.from("menus").upsert({
      restaurant_id: restaurantId,
      foods: [{ id: "online-payment-item", name: "Online Test Meal", price: 200 }],
    }, { onConflict: "restaurant_id" });

    try {
      const order = await api("/api/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantId,
          order: { paymentMethod: "chapa", items: [{ id: "online-payment-item", qty: 1 }] },
        }),
      });
      assert.equal(order.response.status, 200);
      assert.equal(order.body.order.payment.method, "chapa");
      assert.equal(order.body.order.payment.status, "pending");
      assert.equal(order.body.order.payment.amount, 200);

      const cannotConfirmAsCash = await api(
        `/api/payments/${restaurantId}/${order.body.orderId}/confirm-cash`,
        { method: "POST", headers: auth(created.body.token) }
      );
      assert.equal(cannotConfirmAsCash.response.status, 400);
      const payment = await db.from("payment_records").select("*")
        .eq("restaurant_id", restaurantId)
        .eq("order_id", order.body.orderId)
        .single();
      assert.equal(payment.data.status, "pending");
      assert.equal(payment.data.commission, null);

      const bankTransferOrder = await api("/api/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantId,
          order: { paymentMethod: "cbe", items: [{ id: "online-payment-item", qty: 1 }] },
        }),
      });
      assert.equal(bankTransferOrder.response.status, 200);
      assert.equal(bankTransferOrder.body.order.payment.status, "pending");
      const verifiedTransfer = await api(
        `/api/payments/${restaurantId}/${bankTransferOrder.body.orderId}/verify-manual`,
        {
          method: "POST",
          headers: auth(created.body.token, { "Content-Type": "application/json" }),
          body: JSON.stringify({
            transactionReference: "CBE-TEST-REFERENCE",
            reason: "Matched the bank statement in this isolated integration test",
          }),
        }
      );
      assert.equal(verifiedTransfer.response.status, 200);
      assert.equal(verifiedTransfer.body.payment.status, "paid");
      assert.equal(verifiedTransfer.body.payment.commission.amount, 11);
      const repeatedTransferVerification = await api(
        `/api/payments/${restaurantId}/${bankTransferOrder.body.orderId}/verify-manual`,
        {
          method: "POST",
          headers: auth(created.body.token, { "Content-Type": "application/json" }),
          body: JSON.stringify({
            transactionReference: "CBE-TEST-REFERENCE",
            reason: "Duplicate test callback",
          }),
        }
      );
      assert.equal(repeatedTransferVerification.response.status, 409);
    } finally {
      await db.from("orders_new").delete().eq("restaurant_id", restaurantId);
      await db.from("payment_records").delete().eq("restaurant_id", restaurantId);
      await db.from("commission_records").delete().eq("restaurant_id", restaurantId);
      await db.from("menus").delete().eq("restaurant_id", restaurantId);
      await db.from("restaurants").delete().eq("id", restaurantId);
    }
  });

  test("manual payment queue is tenant-scoped and manager confirmations or rejections are audited", async () => {
    const createRestaurant = async (name, email) => api("/api/restaurants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, owner: `${name} Owner`, email, password: "manual-payment-pass" }),
    });
    const restaurantA = await createRestaurant("Manual Payment Cafe A", "manual-payment-a@example.com");
    const restaurantB = await createRestaurant("Manual Payment Cafe B", "manual-payment-b@example.com");
    assert.equal(restaurantA.response.status, 200);
    assert.equal(restaurantB.response.status, 200);
    const restaurantId = restaurantA.body.restaurant.id;
    await db.from("menus").upsert({
      restaurant_id: restaurantId,
      foods: [{ id: "manual-payment-item", name: "Transfer Test Meal", price: 500 }],
    }, { onConflict: "restaurant_id" });
    const managerId = `manual-manager-${crypto.randomUUID()}`;
    const kitchenId = `manual-kitchen-${crypto.randomUUID()}`;
    const addStaff = async (id, name, role, pin) => api(`/api/staff/${restaurantId}`, {
      method: "POST",
      headers: auth(restaurantA.body.token, { "Content-Type": "application/json" }),
      body: JSON.stringify({ member: { id, name, role, pin } }),
    });

    try {
      const managerSaved = await addStaff(managerId, "Manual Payment Manager", "Manager", "615001");
      const kitchenSaved = await addStaff(kitchenId, "Manual Payment Kitchen", "Kitchen Staff", "615002");
      assert.equal(managerSaved.response.status, 200);
      assert.equal(kitchenSaved.response.status, 200);
      const login = async (staffId, pin) => api(`/api/staff/${restaurantId}/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ staffId, pin }),
      });
      const manager = await login(managerId, "615001");
      const kitchen = await login(kitchenId, "615002");
      assert.equal(manager.response.status, 200);
      assert.equal(kitchen.response.status, 200);

      const placeTransferOrder = async (method) => {
        const order = await api("/api/order", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            restaurantId,
            order: { paymentMethod: method, items: [{ id: "manual-payment-item", qty: 1 }] },
          }),
        });
        assert.equal(order.response.status, 200);
        assert.equal(order.body.order.payment.status, "pending");
        return order.body.orderId;
      };
      const telebirrOrderId = await placeTransferOrder("telebirr");
      const bankOrderId = await placeTransferOrder("bank_transfer");

      const manualQueue = () => api(`/api/payments/${restaurantId}/pending-manual`);
      assert.equal((await manualQueue()).response.status, 401);
      assert.equal((await manualQueue()).body.success, false);
      assert.equal((await api(`/api/payments/${restaurantId}/pending-manual`, {
        headers: auth(restaurantB.body.token),
      })).response.status, 403);
      const adminToken = signToken({ role: "admin", sub: "manual-payment-admin" });
      assert.equal((await api(`/api/payments/${restaurantId}/pending-manual`, {
        headers: auth(adminToken),
      })).response.status, 403);
      assert.equal((await api(`/api/payments/${restaurantId}/pending-manual`, {
        headers: auth(kitchen.body.token),
      })).response.status, 403);

      const ownerQueue = await api(`/api/payments/${restaurantId}/pending-manual`, {
        headers: auth(restaurantA.body.token),
      });
      assert.equal(ownerQueue.response.status, 200);
      assert.equal(ownerQueue.body.payments.length, 2);
      const managerQueue = await api(`/api/payments/${restaurantId}/pending-manual`, {
        headers: auth(manager.body.token),
      });
      assert.equal(managerQueue.response.status, 200);
      assert.deepEqual(managerQueue.body.payments.map((item) => item.payment.method).sort(), ["bank_transfer", "telebirr"]);

      const verifyHeaders = auth(manager.body.token, { "Content-Type": "application/json" });
      const verifyPath = `/api/payments/${restaurantId}/${telebirrOrderId}/verify-manual`;
      const crossRestaurantVerify = await api(verifyPath, {
        method: "POST",
        headers: auth(restaurantB.body.token, { "Content-Type": "application/json" }),
        body: JSON.stringify({ transactionReference: "FOREIGN-REF", reason: "Should not be authorized." }),
      });
      assert.equal(crossRestaurantVerify.response.status, 403);
      const kitchenVerify = await api(verifyPath, {
        method: "POST",
        headers: auth(kitchen.body.token, { "Content-Type": "application/json" }),
        body: JSON.stringify({ transactionReference: "KITCHEN-REF", reason: "Should not be authorized." }),
      });
      assert.equal(kitchenVerify.response.status, 403);
      const adminVerify = await api(verifyPath, {
        method: "POST",
        headers: auth(adminToken, { "Content-Type": "application/json" }),
        body: JSON.stringify({ transactionReference: "ADMIN-REF", reason: "Should not be authorized." }),
      });
      assert.equal(adminVerify.response.status, 403);

      const verified = await api(`/api/payments/${restaurantId}/${telebirrOrderId}/verify-manual`, {
        method: "POST",
        headers: verifyHeaders,
        body: JSON.stringify({
          transactionReference: "TEL-EXTERNAL-REF-01",
          reason: "Manually matched against the merchant transaction record.",
        }),
      });
      assert.equal(verified.response.status, 200);
      assert.equal(verified.body.payment.status, "paid");
      assert.equal(verified.body.payment.confirmedBy.role, "manager");
      assert.equal(verified.body.payment.confirmedBy.id, managerId);
      assert.ok(verified.body.payment.confirmedAt);
      assert.equal(Object.hasOwn(verified.body.payment, "commission"), false);
      const duplicateVerification = await api(`/api/payments/${restaurantId}/${telebirrOrderId}/verify-manual`, {
        method: "POST",
        headers: verifyHeaders,
        body: JSON.stringify({
          transactionReference: "TEL-EXTERNAL-REF-01",
          reason: "Duplicate confirmation attempt.",
        }),
      });
      assert.equal(duplicateVerification.response.status, 409);

      const rejected = await api(`/api/payments/${restaurantId}/${bankOrderId}/reject-manual`, {
        method: "POST",
        headers: verifyHeaders,
        body: JSON.stringify({
          transactionReference: "BANK-UNMATCHED-REF",
          reason: "Reference did not match the restaurant account records.",
        }),
      });
      assert.equal(rejected.response.status, 200);
      assert.equal(rejected.body.payment.status, "rejected");
      assert.equal(rejected.body.payment.rejectionReason, "Reference did not match the restaurant account records.");
      assert.equal(rejected.body.payment.rejectedBy.role, "manager");
      assert.ok(rejected.body.payment.rejectedAt);
      const rejectedPayment = await db.from("payment_records").select("*")
        .eq("restaurant_id", restaurantId)
        .eq("order_id", bankOrderId)
        .single();
      assert.equal(rejectedPayment.data.commission, null);
      const duplicateRejection = await api(`/api/payments/${restaurantId}/${bankOrderId}/reject-manual`, {
        method: "POST",
        headers: verifyHeaders,
        body: JSON.stringify({
          transactionReference: "BANK-UNMATCHED-REF",
          reason: "Duplicate rejection.",
        }),
      });
      assert.equal(duplicateRejection.response.status, 409);

      const orderStatus = await api(`/api/order/${restaurantId}/${telebirrOrderId}`);
      assert.equal(orderStatus.body.order.status, "pending");
      assert.equal(orderStatus.body.order.payment.status, "paid");
      const remainingQueue = await manualQueueWithOwner(restaurantId, restaurantA.body.token);
      assert.equal(remainingQueue.body.payments.length, 0);
      const commissionRows = await db.from("commission_records").select("*").eq("restaurant_id", restaurantId);
      assert.equal(commissionRows.data.length, 1);
      assert.equal(commissionRows.data[0].order_id, telebirrOrderId);
    } finally {
      await db.from("orders_new").delete().eq("restaurant_id", restaurantId);
      await db.from("payment_records").delete().eq("restaurant_id", restaurantId);
      await db.from("commission_records").delete().eq("restaurant_id", restaurantId);
      await db.from("staff").delete().eq("restaurant_id", restaurantId);
      await db.from("menus").delete().eq("restaurant_id", restaurantId);
      await db.from("restaurants").delete().eq("id", restaurantId);
      await db.from("restaurants").delete().eq("id", restaurantB.body.restaurant.id);
    }

    async function manualQueueWithOwner(id, token) {
      return api(`/api/payments/${id}/pending-manual`, { headers: auth(token) });
    }
  });

  test("customer orders use menu prices and reject unavailable items and unowned tables", async () => {
    const created = await api("/api/restaurants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Trusted Pricing Cafe",
        owner: "Pricing Test Owner",
        email: "trusted-pricing@example.com",
        password: "pricing-test-pass",
      }),
    });
    assert.equal(created.response.status, 200);
    const restaurantId = created.body.restaurant.id;
    await db.from("menus").upsert({
      restaurant_id: restaurantId,
      foods: [
        { id: "tea-menu-item", name: "Tea", price: 25, available: true },
        { id: "sold-out-menu-item", name: "Sold Out", price: 60, available: false },
      ],
    }, { onConflict: "restaurant_id" });
    await db.from("tables").insert({
      id: "trusted-pricing-table-5",
      restaurant_id: restaurantId,
      table_number: 5,
      name: "Table 5",
      capacity: 4,
    });
    const foreignRestaurant = await api("/api/restaurants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Foreign Table Cafe",
        owner: "Foreign Table Owner",
        email: "foreign-table@example.com",
        password: "foreign-table-pass",
      }),
    });
    assert.equal(foreignRestaurant.response.status, 200);
    await db.from("tables").insert({
      id: "foreign-order-table-5",
      restaurant_id: foreignRestaurant.body.restaurant.id,
      table_number: 5,
      name: "Table 5",
      capacity: 4,
    });

    try {
      const manipulated = await api("/api/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantId,
          order: {
            id: "client-chosen-order-id",
            table: "5",
            items: [{ id: "tea-menu-item", name: "Tea", price: 0.01, qty: 2 }],
            subtotal: 0.02,
            total: 0.02,
            status: "collected",
          },
        }),
      });
      assert.equal(manipulated.response.status, 200);
      assert.notEqual(manipulated.body.orderId, "client-chosen-order-id");
      assert.equal(manipulated.body.order.total, 50);
      assert.equal(manipulated.body.order.subtotal, 50);
      assert.equal(manipulated.body.order.items[0].price, 25);
      assert.equal(manipulated.body.order.items[0].lineTotal, 50);
      assert.equal(manipulated.body.order.status, "pending");
      const saved = await db.from("orders_new").select("order_data")
        .eq("id", manipulated.body.orderId).single();
      assert.equal(saved.data.order_data.total, 50);
      assert.equal(saved.data.order_data.items[0].price, 25);

      const unavailable = await api("/api/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantId,
          order: { table: "5", items: [{ id: "sold-out-menu-item", qty: 1 }] },
        }),
      });
      assert.equal(unavailable.response.status, 400);

      const unknownItem = await api("/api/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantId,
          order: { table: "5", items: [{ name: "Not on the menu", price: 1 }] },
        }),
      });
      assert.equal(unknownItem.response.status, 400);

      const unownedTable = await api("/api/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantId,
          order: { table: "999", items: [{ id: "tea-menu-item", qty: 1 }] },
        }),
      });
      assert.equal(unownedTable.response.status, 400);

      const foreignTable = await api("/api/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantId,
          order: { table: "foreign-order-table-5", items: [{ id: "tea-menu-item", qty: 1 }] },
        }),
      });
      assert.equal(foreignTable.response.status, 400);

      const unknownRestaurant = await api("/api/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantId: "missing-restaurant",
          order: { items: [{ name: "Tea", price: 1 }] },
        }),
      });
      assert.equal(unknownRestaurant.response.status, 404);
    } finally {
      await db.from("orders_new").delete().eq("restaurant_id", restaurantId);
      await db.from("tables").delete().eq("id", "trusted-pricing-table-5");
      await db.from("tables").delete().eq("id", "foreign-order-table-5");
      await db.from("restaurants").delete().eq("id", foreignRestaurant.body.restaurant.id);
      await db.from("menus").delete().eq("restaurant_id", restaurantId);
      await db.from("restaurants").delete().eq("id", restaurantId);
    }
  });

  test("menu and order changes are shared across clients and isolated by restaurant", async () => {
    const createRestaurant = async (name, email) => api("/api/restaurants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, owner: name, email, password: `${name}-test-pass` }),
    });
    const restaurantA = await createRestaurant("Shared Data Cafe", "shared-data@example.com");
    const restaurantB = await createRestaurant("Separate Data Cafe", "separate-data@example.com");
    assert.equal(restaurantA.response.status, 200);
    assert.equal(restaurantB.response.status, 200);

    const restaurantAId = restaurantA.body.restaurant.id;
    const restaurantBId = restaurantB.body.restaurant.id;
    const ownerAHeaders = auth(restaurantA.body.token, { "Content-Type": "application/json" });
    const ownerBHeaders = auth(restaurantB.body.token, { "Content-Type": "application/json" });
    const tableId = "shared-data-table";
    const waiterId = "EMP-shared-data-waiter";
    const kitchenId = "EMP-shared-data-kitchen";

    try {
      const table = await api(`/api/tables/${restaurantAId}`, {
        method: "POST",
        headers: ownerAHeaders,
        body: JSON.stringify({
          id: tableId,
          table_number: 14,
          name: "Table 14",
          capacity: 4,
        }),
      });
      assert.equal(table.response.status, 201);

      const menuWrite = await api(`/api/menu/${restaurantAId}`, {
        method: "POST",
        headers: ownerAHeaders,
        body: JSON.stringify({
          foods: [{
            id: "shared-data-tea",
            name: "Tea",
            price: 35,
            description: "Freshly brewed",
            category: "Drinks",
            image: "https://example.test/tea.jpg",
            available: true,
          }],
        }),
      });
      assert.equal(menuWrite.response.status, 200);

      const menuReadFromCustomerClient = await api(
        `/api/menu/${restaurantAId}?table=${encodeURIComponent(tableId)}`
      );
      assert.equal(menuReadFromCustomerClient.response.status, 200);
      assert.equal(menuReadFromCustomerClient.body.restaurant.id, restaurantAId);
      assert.equal(menuReadFromCustomerClient.body.foods[0].name, "Tea");
      assert.equal(menuReadFromCustomerClient.body.foods[0].description, "Freshly brewed");
      assert.equal(menuReadFromCustomerClient.body.foods[0].category, "Drinks");
      assert.deepEqual(menuReadFromCustomerClient.body.categories, ["Drinks"]);
      assert.equal(menuReadFromCustomerClient.body.foods[0].image, "https://example.test/tea.jpg");
      assert.equal(menuReadFromCustomerClient.body.table.id, tableId);
      assert.equal(menuReadFromCustomerClient.response.headers.get("cache-control"), "no-store");

      for (const [id, name, role] of [
        [waiterId, "Shared Data Waiter", "Waiter"],
        [kitchenId, "Shared Data Kitchen", "Kitchen"],
      ]) {
        const savedStaff = await api(`/api/staff/${restaurantAId}`, {
          method: "POST",
          headers: ownerAHeaders,
          body: JSON.stringify({
            member: {
              id,
              name,
              role,
              pin: role === "Waiter" ? "612345" : "712345",
              ...(role === "Waiter" ? { assigned_table_ids: [tableId] } : {}),
            },
          }),
        });
        assert.equal(savedStaff.response.status, 200);
      }

      const loginStaff = async (staffId, pin) => api(`/api/staff/${restaurantAId}/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ staffId, pin }),
      });
      const waiterLogin = await loginStaff(waiterId, "612345");
      const kitchenLogin = await loginStaff(kitchenId, "712345");
      assert.equal(waiterLogin.response.status, 200);
      assert.equal(kitchenLogin.response.status, 200);

      const customerOrder = await api("/api/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantId: restaurantAId,
          order: { table: "14", items: [{ id: "shared-data-tea", qty: 2 }] },
        }),
      });
      assert.equal(customerOrder.response.status, 200);
      const orderId = customerOrder.body.orderId;

      const ownerOrders = await api(`/api/orders/${restaurantAId}`, {
        headers: auth(restaurantA.body.token),
      });
      const waiterOrders = await api(`/api/orders/${restaurantAId}`, {
        headers: auth(waiterLogin.body.token),
      });
      const kitchenOrders = await api(`/api/orders/${restaurantAId}`, {
        headers: auth(kitchenLogin.body.token),
      });
      for (const clientOrders of [ownerOrders, waiterOrders, kitchenOrders]) {
        assert.equal(clientOrders.response.status, 200);
        assert.equal(clientOrders.body.some((order) => order.id === orderId), true);
      }

      const waiterAccept = await api(`/api/orders/${restaurantAId}/${orderId}`, {
        method: "PUT",
        headers: auth(waiterLogin.body.token, { "Content-Type": "application/json" }),
        body: JSON.stringify({ status: "accepted" }),
      });
      assert.equal(waiterAccept.response.status, 200);

      const kitchenUpdate = await api(`/api/orders/${restaurantAId}/${orderId}`, {
        method: "PUT",
        headers: auth(kitchenLogin.body.token, { "Content-Type": "application/json" }),
        body: JSON.stringify({ status: "preparing" }),
      });
      assert.equal(kitchenUpdate.response.status, 200);
      const kitchenReady = await api(`/api/orders/${restaurantAId}/${orderId}`, {
        method: "PUT",
        headers: auth(kitchenLogin.body.token, { "Content-Type": "application/json" }),
        body: JSON.stringify({ status: "ready" }),
      });
      assert.equal(kitchenReady.response.status, 200);

      const refreshedOwnerOrders = await api(`/api/orders/${restaurantAId}`, {
        headers: auth(restaurantA.body.token),
      });
      const refreshedCustomerOrder = await api(`/api/order/${restaurantAId}/${orderId}`);
      assert.equal(refreshedOwnerOrders.body.find((order) => order.id === orderId).status, "ready");
      assert.equal(refreshedCustomerOrder.body.order.status, "ready");

      const foreignOwnerOrders = await api(`/api/orders/${restaurantAId}`, {
        headers: auth(restaurantB.body.token),
      });
      const foreignOrderUpdate = await api(`/api/orders/${restaurantBId}/${orderId}`, {
        method: "PUT",
        headers: ownerBHeaders,
        body: JSON.stringify({ status: "cancelled" }),
      });
      const foreignOrderRead = await api(`/api/order/${restaurantBId}/${orderId}`);
      const foreignMenuWrite = await api(`/api/menu/${restaurantAId}`, {
        method: "POST",
        headers: ownerBHeaders,
        body: JSON.stringify({ foods: [{ id: "foreign-menu-item", name: "Other", price: 1 }] }),
      });
      assert.equal(foreignOwnerOrders.response.status, 403);
      assert.equal(foreignOrderUpdate.response.status, 404);
      assert.equal(foreignOrderRead.response.status, 404);
      assert.equal(foreignMenuWrite.response.status, 401);
    } finally {
      await db.from("orders_new").delete().eq("restaurant_id", restaurantAId);
      await db.from("tables").delete().eq("restaurant_id", restaurantAId);
      await db.from("menus").delete().eq("restaurant_id", restaurantAId);
      await db.from("staff").delete().eq("restaurant_id", restaurantAId);
      await db.from("restaurants").delete().eq("id", restaurantAId);
      await db.from("restaurants").delete().eq("id", restaurantBId);
    }
  });

  test("order submissions are idempotent and bound to restaurant, session, and request", async () => {
    const created = await api("/api/restaurants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Idempotent Orders Cafe",
        owner: "Idempotency Tester",
        email: "idempotency-orders@example.com",
        password: "idempotency-orders-pass",
      }),
    });
    assert.equal(created.response.status, 200);
    const restaurantId = created.body.restaurant.id;
    await db.from("menus").upsert({
      restaurant_id: restaurantId,
      foods: [{ id: "idempotent-tea", name: "Tea", price: 25, available: true }],
    }, { onConflict: "restaurant_id" });
    await db.from("tables").insert({
      id: "idempotent-table-5",
      restaurant_id: restaurantId,
      table_number: 5,
      name: "Table 5",
    });

    const key = "order-attempt-0123456789";
    const session = "customer-session-0123456789";
    const order = {
      table: "5",
      items: [{ id: "idempotent-tea", name: "Tea", price: 0.01, qty: 2 }],
      total: 0.02,
    };
    const submit = (idempotencyKey, customerSession, requestOrder = order) => api("/api/order", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey,
        "X-Customer-Session": customerSession,
      },
      body: JSON.stringify({ restaurantId, order: requestOrder }),
    });

    try {
      const missingContext = await api("/api/order", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": key },
        body: JSON.stringify({ restaurantId, order }),
      });
      assert.equal(missingContext.response.status, 400);

      const concurrent = await Promise.all([submit(key, session), submit(key, session)]);
      assert.deepEqual(concurrent.map((result) => result.response.status), [200, 200]);
      assert.equal(concurrent[0].body.orderId, concurrent[1].body.orderId);
      assert.equal(concurrent[0].body.order.total, 50);
      assert.equal(concurrent[1].body.order.total, 50);

      const stored = await db.from("orders_new").select("*").eq("restaurant_id", restaurantId);
      assert.equal(stored.data.length, 1);
      assert.equal(stored.data[0].order_data.total, 50);
      assert.equal(stored.data[0].idempotency.contextHash.length, 64);
      assert.equal(stored.data[0].idempotency.requestHash.length, 64);
      assert.equal(JSON.stringify(stored.data[0]).includes(key), false);
      assert.equal(JSON.stringify(stored.data[0]).includes(session), false);

      const changedSession = await submit(key, "different-customer-session-0123");
      assert.equal(changedSession.response.status, 409);
      const changedOrder = await submit(key, session, {
        ...order,
        items: [{ ...order.items[0], qty: 3 }],
      });
      assert.equal(changedOrder.response.status, 409);
      const replay = await submit(key, session);
      assert.equal(replay.response.status, 200);
      assert.equal(replay.body.orderId, concurrent[0].body.orderId);
      assert.equal(replay.body.replayed, true);
    } finally {
      await db.from("orders_new").delete().eq("restaurant_id", restaurantId);
      await db.from("tables").delete().eq("restaurant_id", restaurantId);
      await db.from("menus").delete().eq("restaurant_id", restaurantId);
      await db.from("restaurants").delete().eq("id", restaurantId);
    }
  });

  test("waiter, kitchen, owner, and admin order access is role- and tenant-scoped", async () => {
    const createRestaurant = async (name, email) => api("/api/restaurants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, owner: `${name} Owner`, email, password: "role-check-pass" }),
    });
    const restaurantA = await createRestaurant("Role Check Cafe A", "role-check-a@example.com");
    const restaurantB = await createRestaurant("Role Check Cafe B", "role-check-b@example.com");
    assert.equal(restaurantA.response.status, 200);
    assert.equal(restaurantB.response.status, 200);
    const restaurantId = restaurantA.body.restaurant.id;
    const otherRestaurantId = restaurantB.body.restaurant.id;
    const ownerHeaders = auth(restaurantA.body.token, { "Content-Type": "application/json" });
    const tableId = "role-check-table-5";
    await db.from("tables").insert({
      id: tableId,
      restaurant_id: restaurantId,
      table_number: 5,
      name: "Table 5",
    });
    await db.from("tables").insert({
      id: "role-check-table-6",
      restaurant_id: restaurantId,
      table_number: 6,
      name: "Table 6",
    });
    const createStaff = async (member) => api(`/api/staff/${restaurantId}`, {
      method: "POST",
      headers: ownerHeaders,
      body: JSON.stringify({ member }),
    });
    const waiter = await createStaff({
      id: "EMP-role-check-waiter",
      name: "Role Test Waiter",
      role: "Waiter",
      pin: "123456",
      assigned_table_ids: [tableId],
    });
    const kitchen = await createStaff({
      id: "EMP-role-check-kitchen",
      name: "Role Test Kitchen",
      role: "Kitchen",
      pin: "654321",
    });
    const manager = await createStaff({
      id: "EMP-role-check-manager",
      name: "Role Test Manager",
      role: "Manager",
      pin: "456789",
    });
    assert.equal(waiter.response.status, 200);
    assert.equal(kitchen.response.status, 200);
    assert.equal(manager.response.status, 200);
    const login = async (staffId, pin) => api(`/api/staff/${restaurantId}/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ staffId, pin }),
    });
    const waiterLogin = await login("EMP-role-check-waiter", "123456");
    const kitchenLogin = await login("EMP-role-check-kitchen", "654321");
    const managerLogin = await login("EMP-role-check-manager", "456789");
    assert.equal(waiterLogin.response.status, 200);
    assert.equal(kitchenLogin.response.status, 200);
    assert.equal(managerLogin.response.status, 200);
    const sharedOrderId = "role-check-shared-order";
    const otherOrderId = "role-check-unassigned-order";
    const ownerOrderId = "role-check-owner-order";
    const timestamp = new Date().toISOString();
    await db.from("orders_new").insert({
      id: sharedOrderId,
      restaurant_id: restaurantId,
      order_data: {
        id: sharedOrderId,
        status: "pending",
        table: "5",
        customerName: "Amina Test",
        customerPhone: "0912000000",
        items: [{ id: "lifecycle-item", name: "Test Meal", quantity: 2, qty: 2, price: 150, lineTotal: 300 }],
        total: 300,
      },
      created_at: timestamp,
      updated_at: timestamp,
    });
    await db.from("orders_new").insert({
      id: otherOrderId,
      restaurant_id: restaurantId,
      order_data: { id: otherOrderId, status: "pending", table: "6" },
      created_at: timestamp,
      updated_at: timestamp,
    });
    await db.from("orders_new").insert({
      id: ownerOrderId,
      restaurant_id: restaurantId,
      order_data: { id: ownerOrderId, status: "pending", table: "5" },
      created_at: timestamp,
      updated_at: timestamp,
    });
    await db.from("orders_new").insert({
      id: sharedOrderId,
      restaurant_id: otherRestaurantId,
      order_data: { id: sharedOrderId, status: "pending", table: "5" },
    });
    await db.from("payment_records").insert(createPendingPayment({
      restaurantId,
      orderId: sharedOrderId,
      method: "cash",
      amount: 300,
      now: timestamp,
    }));

    try {
      const waiterHeaders = auth(waiterLogin.body.token, { "Content-Type": "application/json" });
      const kitchenHeaders = auth(kitchenLogin.body.token, { "Content-Type": "application/json" });
      const managerHeaders = auth(managerLogin.body.token, { "Content-Type": "application/json" });
      const waiterOrders = await api(`/api/orders/${restaurantId}`, { headers: waiterHeaders });
      assert.deepEqual(new Set(waiterOrders.body.map((order) => order.id)), new Set([sharedOrderId, otherOrderId, ownerOrderId]));
      const waiterOrder = waiterOrders.body.find((order) => order.id === sharedOrderId);
      assert.equal(waiterOrder.customerName, "Amina Test");
      assert.equal(waiterOrder.customerPhone, "0912000000");
      assert.equal(waiterOrder.items[0].quantity, 2);
      assert.equal(waiterOrder.items[0].price, 150);
      assert.equal(waiterOrder.total, 300);
      assert.equal(waiterOrder.payment.status, "pending");
      assert.equal(waiterOrder.waiterAccess.canManage, true);
      assert.equal(waiterOrders.body.find((order) => order.id === otherOrderId).waiterAccess.canManage, false);
      const waiterOtherTenant = await api(`/api/orders/${otherRestaurantId}`, { headers: waiterHeaders });
      assert.equal(waiterOtherTenant.response.status, 403);
      const unauthenticatedUpdate = await api(`/api/orders/${restaurantId}/${sharedOrderId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "accepted" }),
      });
      assert.equal(unauthenticatedUpdate.response.status, 401);
      const simultaneousAccepts = await Promise.all([0, 1].map(() => api(`/api/orders/${restaurantId}/${sharedOrderId}`, {
        method: "PUT",
        headers: waiterHeaders,
        body: JSON.stringify({ status: "accepted" }),
      })));
      assert.deepEqual(simultaneousAccepts.map((result) => result.response.status).sort(), [200, 409]);
      const duplicateWaiterUpdate = await api(`/api/orders/${restaurantId}/${sharedOrderId}`, {
        method: "PUT",
        headers: waiterHeaders,
        body: JSON.stringify({ status: "accepted" }),
      });
      assert.equal(duplicateWaiterUpdate.response.status, 409);
      const waiterCannotPrepare = await api(`/api/orders/${restaurantId}/${sharedOrderId}`, {
        method: "PUT",
        headers: waiterHeaders,
        body: JSON.stringify({ status: "preparing" }),
      });
      assert.equal(waiterCannotPrepare.response.status, 409);
      const waiterUnassignedUpdate = await api(`/api/orders/${restaurantId}/${otherOrderId}`, {
        method: "PUT",
        headers: waiterHeaders,
        body: JSON.stringify({ status: "accepted" }),
      });
      assert.equal(waiterUnassignedUpdate.response.status, 403);
      const waiterCrossTenantUpdate = await api(`/api/orders/${otherRestaurantId}/${sharedOrderId}`, {
        method: "PUT",
        headers: waiterHeaders,
        body: JSON.stringify({ status: "accepted" }),
      });
      assert.equal(waiterCrossTenantUpdate.response.status, 403);
      const waiterOwnerOnlyUpdate = await api(`/api/order/${sharedOrderId}`, {
        method: "PATCH",
        headers: waiterHeaders,
        body: JSON.stringify({ status: "preparing" }),
      });
      assert.equal(waiterOwnerOnlyUpdate.response.status, 403);
      const kitchenOrders = await api(`/api/orders/${restaurantId}`, { headers: kitchenHeaders });
      assert.deepEqual(new Set(kitchenOrders.body.map((order) => order.id)), new Set([sharedOrderId, otherOrderId, ownerOrderId]));
      const kitchenCannotAccept = await api(`/api/orders/${restaurantId}/${otherOrderId}`, {
        method: "PUT",
        headers: kitchenHeaders,
        body: JSON.stringify({ status: "accepted" }),
      });
      assert.equal(kitchenCannotAccept.response.status, 409);
      const kitchenInvalidTransition = await api(`/api/orders/${restaurantId}/${otherOrderId}`, {
        method: "PUT",
        headers: kitchenHeaders,
        body: JSON.stringify({ status: "ready" }),
      });
      assert.equal(kitchenInvalidTransition.response.status, 409);
      const kitchenPreparing = await api(`/api/orders/${restaurantId}/${sharedOrderId}`, {
        method: "PUT",
        headers: kitchenHeaders,
        body: JSON.stringify({ status: "preparing" }),
      });
      assert.equal(kitchenPreparing.response.status, 200);
      const waiterCannotUpdateKitchenProgress = await api(`/api/orders/${restaurantId}/${sharedOrderId}`, {
        method: "PUT",
        headers: waiterHeaders,
        body: JSON.stringify({ status: "ready" }),
      });
      assert.equal(waiterCannotUpdateKitchenProgress.response.status, 409);
      const kitchenReady = await api(`/api/orders/${restaurantId}/${sharedOrderId}`, {
        method: "PUT",
        headers: kitchenHeaders,
        body: JSON.stringify({ status: "ready" }),
      });
      assert.equal(kitchenReady.response.status, 200);
      const orderReady = await api(`/api/order/${restaurantId}/${sharedOrderId}`);
      assert.equal(orderReady.body.order.status, "ready");
      assert.equal(orderReady.body.order.payment.status, "pending");
      const waiterServed = await api(`/api/orders/${restaurantId}/${sharedOrderId}`, {
        method: "PUT",
        headers: waiterHeaders,
        body: JSON.stringify({ status: "completed" }),
      });
      assert.equal(waiterServed.response.status, 200);
      const completedOrder = await api(`/api/order/${restaurantId}/${sharedOrderId}`);
      assert.equal(completedOrder.body.order.status, "completed");
      assert.equal(completedOrder.body.order.payment.status, "pending");
      const unpaidCommission = await db.from("commission_records").select("*").eq("order_id", sharedOrderId);
      assert.equal(unpaidCommission.data.length, 0);

      const managerOrders = await api(`/api/orders/${restaurantId}`, { headers: managerHeaders });
      assert.equal(managerOrders.response.status, 200);
      const managerOtherRestaurant = await api(`/api/orders/${otherRestaurantId}`, { headers: managerHeaders });
      assert.equal(managerOtherRestaurant.response.status, 403);
      const managerCrossTenantUpdate = await api(`/api/orders/${otherRestaurantId}/${sharedOrderId}`, {
        method: "PUT",
        headers: managerHeaders,
        body: JSON.stringify({ status: "accepted" }),
      });
      assert.equal(managerCrossTenantUpdate.response.status, 403);
      const managerAccept = await api(`/api/orders/${restaurantId}/${otherOrderId}`, {
        method: "PUT",
        headers: managerHeaders,
        body: JSON.stringify({ status: "accepted" }),
      });
      assert.equal(managerAccept.response.status, 200);
      const managerCannotSkipKitchen = await api(`/api/orders/${restaurantId}/${otherOrderId}`, {
        method: "PUT",
        headers: managerHeaders,
        body: JSON.stringify({ status: "ready" }),
      });
      assert.equal(managerCannotSkipKitchen.response.status, 409);
      const kitchenManagerOrderPreparing = await api(`/api/orders/${restaurantId}/${otherOrderId}`, {
        method: "PUT",
        headers: kitchenHeaders,
        body: JSON.stringify({ status: "preparing" }),
      });
      assert.equal(kitchenManagerOrderPreparing.response.status, 200);
      const kitchenManagerOrderReady = await api(`/api/orders/${restaurantId}/${otherOrderId}`, {
        method: "PUT",
        headers: kitchenHeaders,
        body: JSON.stringify({ status: "ready" }),
      });
      assert.equal(kitchenManagerOrderReady.response.status, 200);
      const managerCompleted = await api(`/api/orders/${restaurantId}/${otherOrderId}`, {
        method: "PUT",
        headers: managerHeaders,
        body: JSON.stringify({ status: "completed" }),
      });
      assert.equal(managerCompleted.response.status, 200);
      const kitchenPayroll = await api(`/api/payroll/${restaurantId}`, { headers: kitchenHeaders });
      assert.equal(kitchenPayroll.response.status, 403);

      const ownerOrders = await api(`/api/orders/${restaurantId}`, { headers: auth(restaurantA.body.token) });
      assert.equal(ownerOrders.response.status, 200);
      const foreignOwnerOrders = await api(`/api/orders/${restaurantId}`, { headers: auth(restaurantB.body.token) });
      assert.equal(foreignOwnerOrders.response.status, 403);
      const adminLogin = await api("/api/admin-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "melhadiya10@gmail.com", password: "menunova123" }),
      });
      assert.equal(adminLogin.response.status, 200);
      const adminOrders = await api(`/api/orders/${restaurantId}`, { headers: auth(adminLogin.body.token) });
      assert.equal(adminOrders.response.status, 200);
      const adminUpdate = await api(`/api/orders/${restaurantId}/${ownerOrderId}`, {
        method: "PUT",
        headers: auth(adminLogin.body.token, { "Content-Type": "application/json" }),
        body: JSON.stringify({ status: "accepted" }),
      });
      assert.equal(adminUpdate.response.status, 403);

      const ownerUpdate = await api(`/api/order/${ownerOrderId}`, {
        method: "PATCH",
        headers: ownerHeaders,
        body: JSON.stringify({ status: "accepted" }),
      });
      assert.equal(ownerUpdate.response.status, 200);
      const ownerInvalidTransition = await api(`/api/order/${sharedOrderId}`, {
        method: "PATCH",
        headers: ownerHeaders,
        body: JSON.stringify({ status: "accepted" }),
      });
      assert.equal(ownerInvalidTransition.response.status, 409);
      const persistedDuplicates = await db.from("orders_new").select("*").eq("id", sharedOrderId);
      assert.equal(persistedDuplicates.data.length, 2);
      assert.equal(
        persistedDuplicates.data.find((row) => row.restaurant_id === restaurantId).order_data.status,
        "completed"
      );
      assert.equal(
        persistedDuplicates.data.find((row) => row.restaurant_id === otherRestaurantId).order_data.status,
        "pending"
      );
      const ownerDelete = await api(`/api/orders/${restaurantId}/${sharedOrderId}`, {
        method: "DELETE",
        headers: ownerHeaders,
      });
      assert.equal(ownerDelete.response.status, 200);
      const foreignOrder = await db.from("orders_new").select("*")
        .eq("id", sharedOrderId)
        .eq("restaurant_id", otherRestaurantId);
      assert.equal(foreignOrder.data.length, 1);
    } finally {
      await db.from("orders_new").delete().eq("restaurant_id", restaurantId);
      await db.from("orders_new").delete().eq("restaurant_id", otherRestaurantId);
      await db.from("payment_records").delete().eq("restaurant_id", restaurantId);
      await db.from("commission_records").delete().eq("restaurant_id", restaurantId);
      await db.from("tables").delete().eq("restaurant_id", restaurantId);
      await db.from("staff").delete().eq("restaurant_id", restaurantId);
      await db.from("restaurants").delete().eq("id", restaurantId);
      await db.from("restaurants").delete().eq("id", otherRestaurantId);
    }
  });

  test("legacy assigned orders without updated_at continue through the waiter and kitchen lifecycle", async () => {
    const created = await api("/api/restaurants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Legacy Order Compatibility Cafe",
        owner: "Legacy Order Tester",
        email: `legacy-order-${crypto.randomUUID()}@example.com`,
        password: "legacy-order-pass",
      }),
    });
    assert.equal(created.response.status, 200);
    const restaurantId = created.body.restaurant.id;
    const ownerHeaders = auth(created.body.token, { "Content-Type": "application/json" });
    const tableId = `legacy-order-table-${crypto.randomUUID()}`;
    const waiterId = `EMP-legacy-waiter-${crypto.randomUUID()}`;
    const kitchenId = `EMP-legacy-kitchen-${crypto.randomUUID()}`;
    const orderId = `legacy-assigned-${crypto.randomUUID()}`;
    const timestamp = new Date().toISOString();
    await db.from("tables").insert({
      id: tableId,
      restaurant_id: restaurantId,
      table_number: 91,
      name: "Table 91",
    });

    try {
      for (const member of [
        { id: waiterId, name: "Legacy Waiter", role: "Waiter", pin: "123456", assigned_table_ids: [tableId] },
        { id: kitchenId, name: "Legacy Kitchen", role: "Kitchen", pin: "654321" },
      ]) {
        const saved = await api(`/api/staff/${restaurantId}`, {
          method: "POST",
          headers: ownerHeaders,
          body: JSON.stringify({ member }),
        });
        assert.equal(saved.response.status, 200);
      }

      const login = async (staffId, pin) => api(`/api/staff/${restaurantId}/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ staffId, pin }),
      });
      const waiterLogin = await login(waiterId, "123456");
      const kitchenLogin = await login(kitchenId, "654321");
      assert.equal(waiterLogin.response.status, 200);
      assert.equal(kitchenLogin.response.status, 200);
      const waiterHeaders = auth(waiterLogin.body.token, { "Content-Type": "application/json" });
      const kitchenHeaders = auth(kitchenLogin.body.token, { "Content-Type": "application/json" });
      await db.from("orders_new").insert({
        id: orderId,
        restaurant_id: restaurantId,
        order_data: {
          id: orderId,
          status: "assigned",
          table: "91",
          customerName: "Legacy Customer",
          assigned_waiter_id: waiterId,
          assigned_waiter_name: "Legacy Waiter",
          items: [{ id: "legacy-meal", name: "Legacy Meal", qty: 2, price: 80 }],
          total: 160,
          legacyNote: "Preserve this order field",
        },
        created_at: timestamp,
      });
      await db.from("payment_records").insert(createPendingPayment({
        restaurantId,
        orderId,
        method: "cash",
        amount: 160,
        now: timestamp,
      }));

      const listed = await api(`/api/orders/${restaurantId}`, { headers: waiterHeaders });
      assert.equal(listed.response.status, 200);
      const legacyOrder = listed.body.find((order) => order.id === orderId);
      assert.equal(legacyOrder.status, "accepted");
      assert.equal(legacyOrder.waiterAccess.canManage, true);
      assert.equal(legacyOrder.customerName, "Legacy Customer");
      assert.equal(legacyOrder.items[0].name, "Legacy Meal");

      const duplicateAccept = await api(`/api/orders/${restaurantId}/${orderId}`, {
        method: "PUT",
        headers: waiterHeaders,
        body: JSON.stringify({ status: "accepted" }),
      });
      assert.equal(duplicateAccept.response.status, 409);

      const preparing = await api(`/api/orders/${restaurantId}/${orderId}`, {
        method: "PUT",
        headers: kitchenHeaders,
        body: JSON.stringify({ status: "preparing" }),
      });
      assert.equal(preparing.response.status, 200);
      const ready = await api(`/api/orders/${restaurantId}/${orderId}`, {
        method: "PUT",
        headers: kitchenHeaders,
        body: JSON.stringify({ status: "ready" }),
      });
      assert.equal(ready.response.status, 200);
      const waiterSeesReady = await api(`/api/orders/${restaurantId}`, { headers: waiterHeaders });
      assert.equal(waiterSeesReady.body.find((order) => order.id === orderId).status, "ready");

      const completed = await api(`/api/orders/${restaurantId}/${orderId}`, {
        method: "PUT",
        headers: waiterHeaders,
        body: JSON.stringify({ status: "completed" }),
      });
      assert.equal(completed.response.status, 200);
      const invalidTransition = await api(`/api/orders/${restaurantId}/${orderId}`, {
        method: "PUT",
        headers: waiterHeaders,
        body: JSON.stringify({ status: "preparing" }),
      });
      assert.equal(invalidTransition.response.status, 409);

      const persisted = await db.from("orders_new").select("*")
        .eq("id", orderId)
        .eq("restaurant_id", restaurantId)
        .maybeSingle();
      assert.equal(persisted.data.order_data.status, "completed");
      assert.equal(persisted.data.order_data.legacyNote, "Preserve this order field");
      assert.equal(persisted.data.order_data.assigned_waiter_id, waiterId);
      assert.ok(persisted.data.updated_at);
      const publicOrder = await api(`/api/order/${restaurantId}/${orderId}`);
      assert.equal(publicOrder.body.order.payment.status, "pending");
      const commissions = await db.from("commission_records").select("*")
        .eq("restaurant_id", restaurantId)
        .eq("order_id", orderId);
      assert.equal(commissions.data.length, 0);
    } finally {
      await db.from("orders_new").delete().eq("restaurant_id", restaurantId);
      await db.from("payment_records").delete().eq("restaurant_id", restaurantId);
      await db.from("commission_records").delete().eq("restaurant_id", restaurantId);
      await db.from("tables").delete().eq("restaurant_id", restaurantId);
      await db.from("staff").delete().eq("restaurant_id", restaurantId);
      await db.from("restaurants").delete().eq("id", restaurantId);
    }
  });

  test("reviews are public and operational collections stay private", async () => {
    const posted = await api("/api/reviews", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ restaurantId: demoId, comment: "Great tibs", rating: 5 }),
    });
    assert.equal(posted.response.status, 200);
    assert.equal(posted.body.review.rating, 5);
    assert.equal(posted.body.review.comment, "Great tibs");

    const unscopedReviews = await api("/api/reviews");
    assert.equal(unscopedReviews.response.status, 400);

    const reviews = await api(`/api/reviews?restaurantId=${demoId}`);
    assert.equal(reviews.body.some((review) => review.comment === "Great tibs"), true);
    assert.equal(reviews.body.some((review) => review.rating === 5 && review.comment === "Great tibs"), true);

    const legacyRestaurantId = `legacy-review-${crypto.randomUUID()}`;
    const otherLegacyRestaurantId = `legacy-review-other-${crypto.randomUUID()}`;
    const camelCaseId = `camel-review-${crypto.randomUUID()}`;
    const snakeCaseId = `snake-review-${crypto.randomUUID()}`;
    const foreignReviewId = `foreign-review-${crypto.randomUUID()}`;
    await db.from("reviews").insert({
      id: camelCaseId,
      restaurantId: legacyRestaurantId,
      comment: "Legacy camel-case review",
      timestamp: new Date().toISOString(),
    });
    await db.from("reviews").insert({
      id: snakeCaseId,
      restaurant_id: legacyRestaurantId,
      comment: "Legacy snake-case review",
      timestamp: new Date().toISOString(),
    });
    await db.from("reviews").insert({
      id: foreignReviewId,
      restaurant_id: otherLegacyRestaurantId,
      comment: "Another restaurant's review",
      timestamp: new Date().toISOString(),
    });
    const legacyReviews = await api(`/api/reviews?restaurantId=${legacyRestaurantId}`);
    assert.equal(legacyReviews.response.status, 200);
    assert.deepEqual(
      legacyReviews.body.map((review) => review.id).sort(),
      [camelCaseId, snakeCaseId].sort()
    );
    assert.equal(legacyReviews.body.some((review) => review.id === foreignReviewId), false);

    const staff = await api(`/api/staff/${demoId}`);
    assert.equal(staff.response.status, 401);
    const resets = await api("/api/reset-requests");
    assert.equal(resets.response.status, 401);
  });

  test("review deletion includes the tenant predicate when review IDs collide", async () => {
    const createRestaurant = async (name, email) => api("/api/restaurants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, owner: `${name} Owner`, email, password: "review-delete-pass" }),
    });
    const restaurantA = await createRestaurant("Review Delete Cafe A", "review-delete-a@example.com");
    const restaurantB = await createRestaurant("Review Delete Cafe B", "review-delete-b@example.com");
    assert.equal(restaurantA.response.status, 200);
    assert.equal(restaurantB.response.status, 200);

    const sharedReviewId = `shared-review-${crypto.randomUUID()}`;
    const legacyStorageReviewId = `legacy-storage-review-${crypto.randomUUID()}`;
    try {
      await db.from("reviews").insert({
        id: sharedReviewId,
        restaurant_id: restaurantA.body.restaurant.id,
        comment: "Restaurant A review",
      });
      await db.from("reviews").insert({
        id: sharedReviewId,
        restaurant_id: restaurantB.body.restaurant.id,
        comment: "Restaurant B review",
      });
      await db.from("reviews").insert({
        id: null,
        _id: legacyStorageReviewId,
        restaurantId: restaurantA.body.restaurant.id,
        comment: "Legacy storage ID review",
      });

      const unauthenticated = await api(
        `/api/reviews/${restaurantA.body.restaurant.id}/${sharedReviewId}`,
        { method: "DELETE" }
      );
      assert.equal(unauthenticated.response.status, 401);
      const crossRestaurant = await api(
        `/api/reviews/${restaurantA.body.restaurant.id}/${sharedReviewId}`,
        { method: "DELETE", headers: auth(restaurantB.body.token) }
      );
      assert.equal(crossRestaurant.response.status, 403);

      const deleted = await api(
        `/api/reviews/${restaurantA.body.restaurant.id}/${sharedReviewId}`,
        { method: "DELETE", headers: auth(restaurantA.body.token) }
      );
      assert.equal(deleted.response.status, 200);

      const remaining = await db.from("reviews").select("*").eq("id", sharedReviewId);
      assert.equal(remaining.data.length, 1);
      assert.equal(remaining.data[0].restaurant_id, restaurantB.body.restaurant.id);
      const refreshedReviews = await api(`/api/reviews?restaurantId=${restaurantA.body.restaurant.id}`);
      assert.equal(refreshedReviews.body.some((review) => review.id === sharedReviewId), false);

      const deletedLegacy = await api(
        `/api/reviews/${restaurantA.body.restaurant.id}/${legacyStorageReviewId}`,
        { method: "DELETE", headers: auth(restaurantA.body.token) }
      );
      assert.equal(deletedLegacy.response.status, 200);
      const legacyRemaining = await db.from("reviews").select("*").eq("_id", legacyStorageReviewId);
      assert.equal(legacyRemaining.data.length, 0);
    } finally {
      await db.from("reviews").delete().eq("id", sharedReviewId);
      await db.from("reviews").delete().eq("_id", legacyStorageReviewId);
      await db.from("restaurants").delete().eq("id", restaurantA.body.restaurant.id);
      await db.from("restaurants").delete().eq("id", restaurantB.body.restaurant.id);
    }
  });

  test("clear all reviews requires restaurant ownership and persists for only that restaurant", async () => {
    const createRestaurant = async (name, email) => api("/api/restaurants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, owner: `${name} Owner`, email, password: "review-clear-pass" }),
    });
    const restaurantA = await createRestaurant("Review Clear Cafe A", "review-clear-a@example.com");
    const restaurantB = await createRestaurant("Review Clear Cafe B", "review-clear-b@example.com");
    assert.equal(restaurantA.response.status, 200);
    assert.equal(restaurantB.response.status, 200);
    const restaurantAId = restaurantA.body.restaurant.id;
    const restaurantBId = restaurantB.body.restaurant.id;
    const reviewIds = [
      `clear-camel-${crypto.randomUUID()}`,
      `clear-snake-${crypto.randomUUID()}`,
      `clear-foreign-${crypto.randomUUID()}`,
    ];

    try {
      await db.from("reviews").insert({
        id: reviewIds[0],
        restaurantId: restaurantAId,
        rating: 5,
        comment: "Clear camel-case review",
      });
      await db.from("reviews").insert({
        id: reviewIds[1],
        restaurant_id: restaurantAId,
        rating: 4,
        comment: "Clear snake-case review",
      });
      await db.from("reviews").insert({
        id: reviewIds[2],
        restaurant_id: restaurantBId,
        rating: 3,
        comment: "Keep foreign review",
      });

      const unauthenticated = await api(`/api/reviews/${restaurantAId}`, { method: "DELETE" });
      assert.equal(unauthenticated.response.status, 401);
      const crossRestaurant = await api(`/api/reviews/${restaurantAId}`, {
        method: "DELETE",
        headers: auth(restaurantB.body.token),
      });
      assert.equal(crossRestaurant.response.status, 403);

      const cleared = await api(`/api/reviews/${restaurantAId}`, {
        method: "DELETE",
        headers: auth(restaurantA.body.token),
      });
      assert.equal(cleared.response.status, 200);
      assert.equal(cleared.body.success, true);

      const refreshedA = await api(`/api/reviews?restaurantId=${restaurantAId}`);
      const refreshedB = await api(`/api/reviews?restaurantId=${restaurantBId}`);
      assert.equal(refreshedA.body.length, 0);
      assert.deepEqual(refreshedB.body.map((review) => review.id), [reviewIds[2]]);
    } finally {
      for (const reviewId of reviewIds) {
        await db.from("reviews").delete().eq("id", reviewId);
      }
      await db.from("restaurants").delete().eq("id", restaurantAId);
      await db.from("restaurants").delete().eq("id", restaurantBId);
    }
  });

  test("generic operational upserts cannot overwrite another restaurant's row", async () => {
    const createRestaurant = async (name, email) => api("/api/restaurants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, owner: `${name} Owner`, email, password: "tenant-upsert-pass" }),
    });
    const restaurantA = await createRestaurant("Tenant Upsert Cafe A", "tenant-upsert-a@example.com");
    const restaurantB = await createRestaurant("Tenant Upsert Cafe B", "tenant-upsert-b@example.com");
    assert.equal(restaurantA.response.status, 200);
    assert.equal(restaurantB.response.status, 200);

    const sharedItemId = `shared-${crypto.randomUUID()}`;
    const saveItem = (restaurant, token, name) => api(`/api/inventory/${restaurant.id}`, {
      method: "POST",
      headers: auth(token, { "Content-Type": "application/json" }),
      body: JSON.stringify({ item: { id: sharedItemId, name } }),
    });
    try {
      const first = await saveItem(restaurantA.body.restaurant, restaurantA.body.token, "Restaurant A stock");
      const second = await saveItem(restaurantB.body.restaurant, restaurantB.body.token, "Restaurant B stock");
      assert.equal(first.response.status, 200);
      assert.equal(second.response.status, 200);

      const updated = await saveItem(
        restaurantB.body.restaurant,
        restaurantB.body.token,
        "Updated Restaurant B stock"
      );
      assert.equal(updated.response.status, 200);

      const rows = await db.from("inventory").select("*").eq("id", sharedItemId);
      assert.equal(rows.data.length, 2);
      assert.equal(
        rows.data.find((row) => row.restaurant_id === restaurantA.body.restaurant.id).name,
        "Restaurant A stock"
      );
      assert.equal(
        rows.data.find((row) => row.restaurant_id === restaurantB.body.restaurant.id).name,
        "Updated Restaurant B stock"
      );
    } finally {
      await db.from("inventory").delete().eq("restaurant_id", restaurantA.body.restaurant.id);
      await db.from("inventory").delete().eq("restaurant_id", restaurantB.body.restaurant.id);
      await db.from("restaurants").delete().eq("id", restaurantA.body.restaurant.id);
      await db.from("restaurants").delete().eq("id", restaurantB.body.restaurant.id);
    }
  });

  test("waiter-call updates are authenticated and scoped to the owner's restaurant", async () => {
    const createRestaurant = async (name, email) => api("/api/restaurants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, owner: `${name} Owner`, email, password: "restaurant-pass" }),
    });
    const restaurantA = await createRestaurant("Waiter Call Cafe A", "waiter-call-a@example.com");
    const restaurantB = await createRestaurant("Waiter Call Cafe B", "waiter-call-b@example.com");
    assert.equal(restaurantA.response.status, 200);
    assert.equal(restaurantB.response.status, 200);

    const call = await api(`/api/waiter-calls/${restaurantB.body.restaurant.id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ table: "5", message: "Please help" }),
    });
    assert.equal(call.response.status, 200);

    const unauthenticated = await api(
      `/api/waiter-calls/${restaurantB.body.restaurant.id}/${call.body.call.id}`,
      { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: "resolved" }) }
    );
    assert.equal(unauthenticated.response.status, 401);

    const ownerAHeaders = auth(restaurantA.body.token, { "Content-Type": "application/json" });
    const wrongRestaurantPath = await api(
      `/api/waiter-calls/${restaurantB.body.restaurant.id}/${call.body.call.id}`,
      { method: "PUT", headers: ownerAHeaders, body: JSON.stringify({ status: "resolved" }) }
    );
    assert.equal(wrongRestaurantPath.response.status, 403);

    const crossRestaurantCall = await api(
      `/api/waiter-calls/${restaurantA.body.restaurant.id}/${call.body.call.id}`,
      { method: "PUT", headers: ownerAHeaders, body: JSON.stringify({ status: "resolved" }) }
    );
    assert.equal(crossRestaurantCall.response.status, 404);

    const ownerBHeaders = auth(restaurantB.body.token, { "Content-Type": "application/json" });
    const invalidId = await api(`/api/waiter-calls/${restaurantB.body.restaurant.id}/bad%20id`, {
      method: "PUT",
      headers: ownerBHeaders,
      body: JSON.stringify({ status: "resolved" }),
    });
    assert.equal(invalidId.response.status, 400);

    const invalidStatus = await api(
      `/api/waiter-calls/${restaurantB.body.restaurant.id}/${call.body.call.id}`,
      { method: "PUT", headers: ownerBHeaders, body: JSON.stringify({ status: "pending" }) }
    );
    assert.equal(invalidStatus.response.status, 400);

    const allowed = await api(
      `/api/waiter-calls/${restaurantB.body.restaurant.id}/${call.body.call.id}`,
      { method: "PUT", headers: ownerBHeaders, body: JSON.stringify({ status: "resolved" }) }
    );
    assert.equal(allowed.response.status, 200);
    const calls = await api(`/api/waiter-calls/${restaurantB.body.restaurant.id}`, {
      headers: auth(restaurantB.body.token),
    });
    assert.equal(calls.body.find((item) => item.id === call.body.call.id).status, "resolved");
  });

  test("public staff list includes staff saved in the legacy nested format", async () => {
    await db.from("staff").insert({
      restaurant_id: demoId,
      member: {
        id: "EMP-legacy-attendance-test",
        name: "Legacy Staff",
        role: "Waiter",
        status: "Active",
      },
    });

    const listed = await api(`/api/staff/${demoId}/public`);
    assert.equal(listed.response.status, 200);
    assert.equal(
      listed.body.staff.some(
        (member) => member.id === "EMP-legacy-attendance-test" && member.name === "Legacy Staff"
      ),
      true
    );
  });

  test("staff saved by the owner appears in the public attendance staff list", async () => {
    const created = await api("/api/restaurants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Attendance Workflow Cafe",
        owner: "Workflow Tester",
        email: "attendance-workflow@example.com",
        password: "attendance-pass",
      }),
    });
    assert.equal(created.response.status, 200);
    const restaurantId = created.body.restaurant.id;
    const token = created.body.token;
    const member = {
      id: "EMP-attendance-workflow-test",
      name: "Workflow Staff",
      role: "Waiter",
      status: "Active",
      phone: "+251900000000",
      pin: "123456",
      dailyRate: 25,
      monthlySalary: 750,
      faceData: "private-face-data",
    };
    try {
      const shortPin = await api(`/api/staff/${restaurantId}`, {
        method: "POST",
        headers: auth(token, { "Content-Type": "application/json" }),
        body: JSON.stringify({
          member: { id: "EMP-short-pin-test", name: "Short PIN", role: "Waiter", pin: "1234" },
        }),
      });
      assert.equal(shortPin.response.status, 400);
      assert.equal(JSON.stringify(shortPin.body).includes("1234"), false);

      const saved = await api(`/api/staff/${restaurantId}`, {
        method: "POST",
        headers: auth(token, { "Content-Type": "application/json" }),
        body: JSON.stringify({ member }),
      });
      assert.equal(saved.response.status, 200);
      assert.equal(saved.body.member?.id, member.id, JSON.stringify(saved.body));

      const attendanceList = await api(`/api/staff/${restaurantId}/public`);
      assert.equal(attendanceList.response.status, 200);
      const publicMember = attendanceList.body.staff.find((row) => row.id === member.id);
      assert.deepEqual(publicMember, {
        id: member.id,
        name: member.name,
        role: member.role,
        status: member.status,
      });

      const privateUnauthenticated = await api(`/api/staff/${restaurantId}`);
      assert.equal(privateUnauthenticated.response.status, 401);
      const privateOtherRestaurant = await api(`/api/staff/${restaurantId}`, {
        headers: auth((await api("/api/restaurant-login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ restaurantId: demoId, password: "owner1234" }),
        })).body.token),
      });
      assert.equal(privateOtherRestaurant.response.status, 403);
      const privateAuthorized = await api(`/api/staff/${restaurantId}`, { headers: auth(token) });
      assert.equal(privateAuthorized.response.status, 200);
      const authorizedMember = privateAuthorized.body.find((row) => row.id === member.id);
      assert.equal(authorizedMember.phone, member.phone);
      assert.equal(authorizedMember.daily_rate, member.dailyRate);
      assert.equal("pin" in authorizedMember, false);
      assert.equal("pin_hash" in authorizedMember, false);
      const secondOwnerSession = await api("/api/restaurant-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ restaurantId, password: "attendance-pass" }),
      });
      assert.equal(secondOwnerSession.response.status, 200);
      const reloadedStaff = await api(`/api/staff/${restaurantId}`, {
        headers: auth(secondOwnerSession.body.token),
      });
      assert.equal(reloadedStaff.response.status, 200);
      assert.equal(reloadedStaff.body.some((row) => row.id === member.id), true);

      const { data: storedStaff } = await db.from("staff").select("*");
      const storedMember = storedStaff.find((row) => row.id === member.id);
      assert.match(storedMember.pin_hash, /^\$2[aby]\$/);
      assert.equal(storedMember.pin, null);
      const staffLogin = await api(`/api/staff/${restaurantId}/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ staffId: member.id, pin: member.pin }),
      });
      assert.equal(staffLogin.response.status, 200);
      assert.equal(staffLogin.body.staff.id, member.id);
      assert.equal("pin" in staffLogin.body.staff, false);
      assert.equal("pin_hash" in staffLogin.body.staff, false);
      const crossRestaurantLogin = await api(`/api/staff/${demoId}/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ staffId: member.id, pin: member.pin }),
      });
      assert.equal(crossRestaurantLogin.response.status, 401);

      const attendancePath = `/api/attendance/${restaurantId}`;
      const unauthenticatedAttendance = await api(attendancePath, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ staffId: member.id, action: "check-in" }),
      });
      assert.equal(unauthenticatedAttendance.response.status, 401);

      const attendanceHeaders = auth(staffLogin.body.token, { "Content-Type": "application/json" });
      const crossRestaurantAttendance = await api(`/api/attendance/${demoId}`, {
        method: "POST",
        headers: attendanceHeaders,
        body: JSON.stringify({ action: "check-in" }),
      });
      assert.equal(crossRestaurantAttendance.response.status, 403);

      const spoofedStaffAttendance = await api(attendancePath, {
        method: "POST",
        headers: attendanceHeaders,
        body: JSON.stringify({ staffId: "another-staff", action: "check-in" }),
      });
      assert.equal(spoofedStaffAttendance.response.status, 403);

      const ownerAttendanceAttempt = await api(attendancePath, {
        method: "POST",
        headers: auth(token, { "Content-Type": "application/json" }),
        body: JSON.stringify({ staffId: member.id, action: "check-in" }),
      });
      assert.equal(ownerAttendanceAttempt.response.status, 403);
      const adminLogin = await api("/api/admin-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "melhadiya10@gmail.com", password: "menunova123" }),
      });
      assert.equal(adminLogin.response.status, 200);
      const adminAttendanceAttempt = await api(attendancePath, {
        method: "POST",
        headers: auth(adminLogin.body.token, { "Content-Type": "application/json" }),
        body: JSON.stringify({ staffId: member.id, action: "check-in" }),
      });
      assert.equal(adminAttendanceAttempt.response.status, 403);

      const checkIn = {
        action: "check-in",
        photo: "data:image/jpeg;base64,dGVzdA==",
        timestamp: "2000-01-01T00:00:00.000Z",
        date: "2000-01-01",
      };
      const simultaneousCheckIns = await Promise.all([
        api(`/api/attendance/${restaurantId}`, {
          method: "POST",
          headers: attendanceHeaders,
          body: JSON.stringify(checkIn),
        }),
        api(`/api/attendance/${restaurantId}`, {
          method: "POST",
          headers: attendanceHeaders,
          body: JSON.stringify(checkIn),
        }),
      ]);
      const submitted = simultaneousCheckIns.find((result) => result.response.status === 200);
      const concurrentDuplicate = simultaneousCheckIns.find((result) => result.response.status === 409);
      assert.ok(submitted, JSON.stringify(simultaneousCheckIns.map(({ response }) => response.status)));
      assert.ok(concurrentDuplicate, JSON.stringify(simultaneousCheckIns.map(({ response }) => response.status)));
      assert.equal(submitted.body.record.staff_id, member.id);
      assert.notEqual(submitted.body.record.timestamp, checkIn.timestamp);
      assert.notEqual(submitted.body.record.date, checkIn.date);
      assert.equal(submitted.body.record.audit[0].action, "check-in");

      const duplicate = await api(`/api/attendance/${restaurantId}`, {
        method: "POST",
        headers: attendanceHeaders,
        body: JSON.stringify({ action: "check-in" }),
      });
      assert.equal(duplicate.response.status, 409);

      const employeeList = await api(attendancePath, { headers: auth(staffLogin.body.token) });
      assert.equal(employeeList.response.status, 403);
      const ownerListUnauthenticated = await api(attendancePath);
      assert.equal(ownerListUnauthenticated.response.status, 401);
      const ownerList = await api(attendancePath, { headers: auth(token) });
      assert.equal(ownerList.response.status, 200);
      assert.equal(ownerList.body.records.length, 1);
      assert.equal(ownerList.body.records[0].staff_id, member.id);

      const staffToday = await api(`${attendancePath}/today`, { headers: auth(staffLogin.body.token) });
      assert.equal(staffToday.response.status, 200);
      assert.equal(staffToday.body.records.length, 1);
      assert.equal("photo" in staffToday.body.records[0], false);

      const checkOut = await api(attendancePath, {
        method: "POST",
        headers: attendanceHeaders,
        body: JSON.stringify({ action: "check-out" }),
      });
      assert.equal(checkOut.response.status, 200);
      assert.equal(checkOut.body.record.checked_out, true);
      assert.ok(checkOut.body.record.check_out_at);
      assert.deepEqual(checkOut.body.record.audit.map((entry) => entry.action), ["check-in", "check-out"]);

      const duplicateCheckOut = await api(attendancePath, {
        method: "POST",
        headers: attendanceHeaders,
        body: JSON.stringify({ action: "check-out" }),
      });
      assert.equal(duplicateCheckOut.response.status, 409);

      const persisted = await db.from("attendance_records").select("*").eq("restaurant_id", restaurantId);
      assert.equal(persisted.data.length, 1);
      assert.ok(persisted.data[0].check_in_at);
      assert.ok(persisted.data[0].check_out_at);
      assert.equal(persisted.data[0].audit.length, 2);

      const manager = {
        id: "EMP-attendance-manager-test",
        name: "Workflow Manager",
        role: "Manager",
        pin: "432198",
      };
      const managerSaved = await api(`/api/staff/${restaurantId}`, {
        method: "POST",
        headers: auth(token, { "Content-Type": "application/json" }),
        body: JSON.stringify({ member: manager }),
      });
      assert.equal(managerSaved.response.status, 200);
      const managerLogin = await api(`/api/staff/${restaurantId}/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ staffId: manager.id, pin: manager.pin }),
      });
      assert.equal(managerLogin.response.status, 200);
      const managerCheckIn = await api(attendancePath, {
        method: "POST",
        headers: auth(managerLogin.body.token, { "Content-Type": "application/json" }),
        body: JSON.stringify({ action: "check-in" }),
      });
      assert.equal(managerCheckIn.response.status, 200);
      assert.equal(managerCheckIn.body.record.staff_id, manager.id);
      const managerAttendance = await api(attendancePath, { headers: auth(managerLogin.body.token) });
      assert.equal(managerAttendance.response.status, 200);
      const managerCrossTenant = await api(`/api/attendance/${demoId}`, {
        headers: auth(managerLogin.body.token),
      });
      assert.equal(managerCrossTenant.response.status, 403);
    } finally {
      await api(`/api/staff/${restaurantId}/${member.id}`, {
        method: "DELETE",
        headers: auth(token),
      });
      await db.from("attendance_records").delete().eq("restaurant_id", restaurantId);
      await db.from("staff").delete().eq("restaurant_id", restaurantId);
      await db.from("restaurants").delete().eq("id", restaurantId);
    }
  });

  test("payroll entries persist on the backend and remain restaurant-scoped", async () => {
    const created = await api("/api/restaurants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Payroll Persistence Cafe",
        owner: "Payroll Tester",
        email: "payroll-persistence@example.com",
        password: "payroll-persistence-pass",
      }),
    });
    assert.equal(created.response.status, 200);
    const restaurantId = created.body.restaurant.id;
    const token = created.body.token;
    const headers = auth(token, { "Content-Type": "application/json" });
    const staff = await api(`/api/staff/${restaurantId}`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        member: { id: "EMP-payroll-persistence-test", name: "Payroll Staff", role: "Waiter", pin: "123456" },
      }),
    });
    assert.equal(staff.response.status, 200);

    try {
      const unauthenticated = await api(`/api/payroll/${restaurantId}`);
      assert.equal(unauthenticated.response.status, 401);
      const crossRestaurant = await api(`/api/payroll/${restaurantId}`, {
        headers: auth((await api("/api/restaurant-login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ restaurantId: demoId, password: "owner1234" }),
        })).body.token),
      });
      assert.equal(crossRestaurant.response.status, 403);

      const invalid = await api(`/api/payroll/${restaurantId}`, {
        method: "POST",
        headers,
        body: JSON.stringify({ employeeId: "foreign-staff", month: "2026-11", bonus: 0, deduction: 0 }),
      });
      assert.equal(invalid.response.status, 404);

      const entry = {
        employeeId: "EMP-payroll-persistence-test",
        month: "2026-11",
        bonus: 250,
        deduction: 25,
        status: "Paid",
        paymentDate: "1900-01-01",
      };
      const saved = await api(`/api/payroll/${restaurantId}`, {
        method: "POST",
        headers,
        body: JSON.stringify({ entry }),
      });
      assert.equal(saved.response.status, 200);
      assert.equal(saved.body.entry.bonus, 250);
      assert.equal(saved.body.entry.deduction, 25);
      assert.notEqual(saved.body.entry.paymentDate, entry.paymentDate);

      const secondOwnerLogin = await api("/api/restaurant-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ restaurantId, password: "payroll-persistence-pass" }),
      });
      assert.equal(secondOwnerLogin.response.status, 200);
      const loaded = await api(`/api/payroll/${restaurantId}`, {
        headers: auth(secondOwnerLogin.body.token),
      });
      assert.equal(loaded.response.status, 200);
      assert.equal(loaded.body.entries.length, 1);
      assert.equal(loaded.body.entries[0].employeeId, entry.employeeId);
      assert.equal(loaded.body.entries[0].status, "Paid");

      const updated = await api(`/api/payroll/${restaurantId}`, {
        method: "POST",
        headers,
        body: JSON.stringify({ entry: { ...entry, bonus: 300, status: "Pending" } }),
      });
      assert.equal(updated.response.status, 200);
      const reread = await api(`/api/payroll/${restaurantId}`, { headers: auth(token) });
      assert.equal(reread.body.entries.length, 1);
      assert.equal(reread.body.entries[0].bonus, 300);
      assert.equal(reread.body.entries[0].paymentDate, null);
    } finally {
      await db.from("payroll_entries").delete().eq("restaurant_id", restaurantId);
      await db.from("staff").delete().eq("restaurant_id", restaurantId);
      await db.from("restaurants").delete().eq("id", restaurantId);
    }
  });

  test("legacy PINs are upgraded on successful login and repeated failures lock the account", async () => {
    const created = await api("/api/restaurants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "PIN Migration Cafe",
        owner: "PIN Tester",
        email: "pin-migration@example.com",
        password: "pin-migration-pass",
      }),
    });
    assert.equal(created.response.status, 200);
    const restaurantId = created.body.restaurant.id;
    const staffId = "EMP-legacy-pin";
    await db.from("staff").insert({
      id: staffId,
      restaurant_id: restaurantId,
      name: "Legacy Staff",
      role: "Waiter",
      status: "Active",
      pin: "5678",
    });
    try {
      const wrongLegacyPin = await api(`/api/staff/${restaurantId}/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ staffId, pin: "0000" }),
      });
      assert.equal(wrongLegacyPin.response.status, 401);
      assert.deepEqual(wrongLegacyPin.body, { success: false, message: "Invalid staff ID or PIN." });
      const { data: unchangedLegacyRows } = await db.from("staff").select("*");
      assert.equal(unchangedLegacyRows.find((row) => row.id === staffId).pin, "5678");

      const legacyLogin = await api(`/api/staff/${restaurantId}/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ staffId, pin: "5678" }),
      });
      assert.equal(legacyLogin.response.status, 200);
      const { data: staffRows } = await db.from("staff").select("*");
      const legacyStaff = staffRows.find((row) => row.id === staffId);
      assert.equal(legacyStaff.pin, null);
      assert.match(legacyStaff.pin_hash, /^\$2[aby]\$/);

      const migratedLogin = await api(`/api/staff/${restaurantId}/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ staffId, pin: "5678" }),
      });
      assert.equal(migratedLogin.response.status, 200);

      const nestedStaffId = "EMP-legacy-nested-pin";
      await db.from("staff").insert({
        member: {
          id: nestedStaffId,
          restaurant_id: restaurantId,
          name: "Nested Legacy Staff",
          role: "Waiter",
          status: "Active",
          pin: "8765",
        },
      });
      const nestedLogin = await api(`/api/staff/${restaurantId}/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ staffId: nestedStaffId, pin: "8765" }),
      });
      assert.equal(nestedLogin.response.status, 200);
      const { data: nestedRows } = await db.from("staff").select("*");
      const nestedStaff = nestedRows.find((row) => row.member?.id === nestedStaffId);
      assert.equal(nestedStaff.member.pin, null);
      assert.match(nestedStaff.member.pin_hash, /^\$2[aby]\$/);

      const currentPinStaffId = "EMP-current-pin-priority";
      const currentPinStaff = await api(`/api/staff/${restaurantId}`, {
        method: "POST",
        headers: auth(created.body.token, { "Content-Type": "application/json" }),
        body: JSON.stringify({
          member: {
            id: currentPinStaffId,
            name: "Current PIN Staff",
            role: "Waiter",
            pin: "246810",
          },
        }),
      });
      assert.equal(currentPinStaff.response.status, 200);
      await db.from("staff").update({ pin: "1357" })
        .eq("id", currentPinStaffId)
        .eq("restaurant_id", restaurantId);
      const stalePinLogin = await api(`/api/staff/${restaurantId}/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ staffId: currentPinStaffId, pin: "1357" }),
      });
      assert.equal(stalePinLogin.response.status, 401);
      assert.equal(JSON.stringify(stalePinLogin.body).includes("1357"), false);
      const currentPinLogin = await api(`/api/staff/${restaurantId}/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ staffId: currentPinStaffId, pin: "246810" }),
      });
      assert.equal(currentPinLogin.response.status, 200);
      const { data: currentPinRows } = await db.from("staff").select("*");
      const currentPinStored = currentPinRows.find((row) => row.id === currentPinStaffId);
      assert.equal(currentPinStored.pin, null);
      assert.match(currentPinStored.pin_hash, /^\$2[aby]\$/);

      const wrongStaffId = "EMP-pin-lockout";
      await db.from("staff").insert({
        id: wrongStaffId,
        restaurant_id: restaurantId,
        name: "Lockout Staff",
        role: "Waiter",
        status: "Active",
        pin_hash: "$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy",
      });
      const previousRateLimitDisabled = process.env.RATE_LIMIT_DISABLED;
      delete process.env.RATE_LIMIT_DISABLED;
      try {
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const invalid = await api(`/api/staff/${restaurantId}/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ staffId: wrongStaffId, pin: "0000" }),
        });
        if (attempt === 0) {
          assert.equal(invalid.response.status, 401);
          assert.deepEqual(invalid.body, { success: false, message: "Invalid staff ID or PIN." });
        } else {
          assert.ok([401, 429].includes(invalid.response.status));
        }
      }
      const locked = await api(`/api/staff/${restaurantId}/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ staffId: wrongStaffId, pin: "5678" }),
      });
      assert.equal(locked.response.status, 429);
      const independentIdentifier = await api(`/api/staff/${restaurantId}/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ staffId: "EMP-independent-lockout", pin: "0000" }),
      });
      assert.equal(independentIdentifier.response.status, 401);
      for (let attempt = 0; attempt < 23; attempt += 1) {
        const sprayedIdentifier = await api(`/api/staff/${restaurantId}/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ staffId: `EMP-pin-spray-${attempt}`, pin: "0000" }),
        });
        assert.equal(sprayedIdentifier.response.status, 401);
      }
      const ipLimitedAttempt = await api(`/api/staff/${restaurantId}/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ staffId: "EMP-pin-spray-last", pin: "0000" }),
      });
      assert.equal(ipLimitedAttempt.response.status, 429);
      } finally {
        if (previousRateLimitDisabled === undefined) delete process.env.RATE_LIMIT_DISABLED;
        else process.env.RATE_LIMIT_DISABLED = previousRateLimitDisabled;
      }
    } finally {
      await db.from("staff").delete().eq("restaurant_id", restaurantId);
    }
  });

  test("registration returns an owner token and does not leak the password", async () => {
    const created = await api("/api/restaurants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Hana",
        owner: "Tester",
        email: "cafe@example.com",
        password: "cafe-pass",
      }),
    });
    assert.equal(created.response.status, 200);
    assert.equal(created.body.restaurant.password, undefined);
    assert.equal(created.body.restaurant.password_hash, undefined);
    assert.equal(created.body.restaurant.pin, undefined);
    assert.equal(created.body.restaurant.pin_hash, undefined);
    assert.equal(created.body.restaurant.email_normalized, undefined);
    assert.equal(typeof created.body.token, "string");
    const id = created.body.restaurant.id;
    assert.match(id, /^[0-9a-f-]{36}$/i);

    const stored = await db.from("restaurants").select("id, password").eq("id", id).single();
    assert.match(stored.data.password, /^\$2[aby]\$/);
    assert.notEqual(stored.data.password, "cafe-pass");

    const login = await api("/api/restaurant-login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ restaurantId: id, password: "cafe-pass" }),
    });
    assert.equal(login.response.status, 200);
    assert.equal(login.body.success, true);
    assert.equal(login.body.restaurant.id, id);
    assert.equal(login.body.restaurant.password, undefined);
    assert.equal(typeof login.body.token, "string");

    const badLogin = await api("/api/restaurant-login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ restaurantId: id, password: "wrong-password" }),
    });
    assert.equal(badLogin.response.status, 401);

    const profile = await api(`/api/restaurants/${encodeURIComponent(id)}`, {
      headers: auth(login.body.token),
    });
    assert.equal(profile.response.status, 200);
    assert.equal(profile.body.id, id);
    assert.equal(profile.body.name, "Hana");
    assert.equal(profile.body.email, "cafe@example.com");
    for (const secret of ["password", "password_hash", "pin", "pin_hash", "token", "email_normalized"]) {
      assert.equal(profile.body[secret], undefined);
    }

    const otherRestaurant = await api("/api/restaurants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Other Cafe",
        owner: "Other Owner",
        email: "other-cafe@example.com",
        password: "other-cafe-pass",
      }),
    });
    assert.equal(otherRestaurant.response.status, 200);
    const ownerList = await api("/api/restaurants", { headers: auth(login.body.token) });
    assert.deepEqual(ownerList.body.restaurants.map((restaurant) => restaurant.id), [id]);

    await db.from("restaurants").update({
      password_hash: "sensitive-password-hash",
      pin_hash: "sensitive-pin-hash",
      reset_token: "sensitive-reset-token",
      api_secret: "sensitive-api-secret",
    }).eq("id", id);
    const updatedProfile = await api(`/api/restaurants/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: auth(login.body.token, { "Content-Type": "application/json" }),
      body: JSON.stringify({ name: "Updated Test Cafe" }),
    });
    assert.equal(updatedProfile.response.status, 200);
    assert.equal(updatedProfile.body.restaurant.name, "Updated Test Cafe");
    for (const secret of ["password_hash", "pin_hash", "reset_token", "api_secret", "email_normalized"]) {
      assert.equal(updatedProfile.body.restaurant[secret], undefined);
    }

    const menuUrl = await api(`/api/menu/${encodeURIComponent(id)}`);
    assert.equal(menuUrl.response.status, 200);
    assert.equal(menuUrl.body.restaurant.id, id);

    const stranger = await api(`/api/restaurants/${demoId}`);
    const otherOwner = await api("/api/restaurant-login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ restaurantId: demoId, password: "owner1234" }),
    });
    const forbidden = await api(`/api/restaurants/${id}`, {
      method: "DELETE",
      headers: auth(otherOwner.body.token),
    });
    assert.equal(forbidden.response.status, 403);
    assert.equal(stranger.body.email, undefined);

    const unauthenticated = await api(`/api/restaurants/${id}`, { method: "DELETE" });
    assert.equal(unauthenticated.response.status, 401);

    const removed = await api(`/api/restaurants/${id}`, {
      method: "DELETE",
      headers: auth(created.body.token),
    });
    assert.equal(removed.response.status, 200);
  });

  test("owner credential changes reject staff tokens even when staff ID equals restaurant ID", async () => {
    const created = await api("/api/restaurants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Quick Lock Authorization Cafe",
        owner: "Quick Lock Tester",
        email: "quick-lock-auth@example.com",
        password: "quick-lock-owner-pass",
      }),
    });
    assert.equal(created.response.status, 200);
    const restaurantId = created.body.restaurant.id;
    const otherOwner = await api("/api/restaurants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Other Quick Lock Cafe",
        owner: "Other Owner",
        email: "other-quick-lock-auth@example.com",
        password: "other-owner-pass",
      }),
    });
    assert.equal(otherOwner.response.status, 200);
    const staffCreated = await api(`/api/staff/${restaurantId}`, {
      method: "POST",
      headers: auth(created.body.token, { "Content-Type": "application/json" }),
      body: JSON.stringify({
        member: {
          id: restaurantId,
          name: "Colliding Staff ID",
          role: "Waiter",
          pin: "123456",
        },
      }),
    });
    assert.equal(staffCreated.response.status, 200);

    try {
      const staffLogin = await api(`/api/staff/${restaurantId}/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ staffId: restaurantId, pin: "123456" }),
      });
      assert.equal(staffLogin.response.status, 200);
      const staffHeaders = auth(staffLogin.body.token, { "Content-Type": "application/json" });
      const passwordChange = await api("/api/owner-change-password", {
        method: "POST",
        headers: staffHeaders,
        body: JSON.stringify({
          restaurantId,
          currentPassword: "quick-lock-owner-pass",
          newPassword: "attacker-selected-pass",
        }),
      });
      assert.equal(passwordChange.response.status, 403);
      const pinChange = await api("/api/owner-change-pin", {
        method: "POST",
        headers: staffHeaders,
        body: JSON.stringify({ restaurantId, newPin: "9876" }),
      });
      assert.equal(pinChange.response.status, 403);

      const otherOwnerHeaders = auth(otherOwner.body.token, { "Content-Type": "application/json" });
      const crossTenantPasswordChange = await api("/api/owner-change-password", {
        method: "POST",
        headers: otherOwnerHeaders,
        body: JSON.stringify({
          restaurantId,
          currentPassword: "quick-lock-owner-pass",
          newPassword: "other-selected-pass",
        }),
      });
      assert.equal(crossTenantPasswordChange.response.status, 403);
      const crossTenantPinChange = await api("/api/owner-change-pin", {
        method: "POST",
        headers: otherOwnerHeaders,
        body: JSON.stringify({ restaurantId, newPin: "8765" }),
      });
      assert.equal(crossTenantPinChange.response.status, 403);

      const unchanged = await db.from("restaurants").select("password, pin")
        .eq("id", restaurantId).maybeSingle();
      assert.equal(await bcrypt.compare("quick-lock-owner-pass", unchanged.data.password), true);
      assert.equal(unchanged.data.pin, undefined);

      const ownerPinChange = await api("/api/owner-change-pin", {
        method: "POST",
        headers: auth(created.body.token, { "Content-Type": "application/json" }),
        body: JSON.stringify({ restaurantId, newPin: "9876" }),
      });
      assert.equal(ownerPinChange.response.status, 200);
      const ownerPasswordChange = await api("/api/owner-change-password", {
        method: "POST",
        headers: auth(created.body.token, { "Content-Type": "application/json" }),
        body: JSON.stringify({
          restaurantId,
          currentPassword: "quick-lock-owner-pass",
          newPassword: "updated-owner-password",
        }),
      });
      assert.equal(ownerPasswordChange.response.status, 200);
      const ownerLoginAfterChange = await api("/api/restaurant-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ restaurantId, password: "updated-owner-password" }),
      });
      assert.equal(ownerLoginAfterChange.response.status, 200);
      const ownerUpdated = await db.from("restaurants").select("pin")
        .eq("id", restaurantId).maybeSingle();
      assert.match(ownerUpdated.data.pin, /^\$2[aby]\$/);
      assert.equal(await bcrypt.compare("9876", ownerUpdated.data.pin), true);
    } finally {
      await db.from("staff").delete().eq("restaurant_id", restaurantId);
      await db.from("restaurants").delete().eq("id", restaurantId);
      await db.from("restaurants").delete().eq("id", otherOwner.body.restaurant.id);
    }
  });

  test("registration validates required fields and rejects duplicate emails", async () => {
    const basePayload = {
      name: "Required Fields Cafe",
      owner: "Required Fields Owner",
      email: "required-fields@example.com",
      password: "required-pass",
    };
    for (const field of ["name", "owner", "email", "password"]) {
      const payload = { ...basePayload };
      delete payload[field];
      const missing = await api("/api/restaurants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      assert.equal(missing.response.status, 400, `${field} is required`);
    }

    const invalidEmail = await api("/api/restaurants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...basePayload, email: "not-an-email" }),
    });
    assert.equal(invalidEmail.response.status, 400);

    const invalidPasswordType = await api("/api/restaurants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...basePayload, password: 123456 }),
    });
    assert.equal(invalidPasswordType.response.status, 400);

    const first = await api("/api/restaurants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(basePayload),
    });
    assert.equal(first.response.status, 200);

    const second = await api("/api/restaurants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...basePayload, name: "Second Required Cafe", email: "second-required@example.com" }),
    });
    assert.equal(second.response.status, 200);

    const duplicate = await api("/api/restaurants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...basePayload, email: "REQUIRED-FIELDS@example.com" }),
    });
    assert.equal(duplicate.response.status, 409);
    assert.equal(duplicate.body.success, false);

    const duplicateProfileEmail = await api(`/api/restaurants/${first.body.restaurant.id}`, {
      method: "PATCH",
      headers: auth(first.body.token, { "Content-Type": "application/json" }),
      body: JSON.stringify({ email: "SECOND-REQUIRED@example.com" }),
    });
    assert.equal(duplicateProfileEmail.response.status, 409);

    await db.from("restaurants").delete().eq("id", first.body.restaurant.id);
    await db.from("restaurants").delete().eq("id", second.body.restaurant.id);
  });

  test("premium entitlement can only be changed by an authenticated admin", async () => {
    const created = await api("/api/restaurants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Premium Authorization Cafe",
        owner: "Premium Test Owner",
        email: "premium-authorization@example.com",
        password: "premium-test-pass",
        isPremium: true,
      }),
    });
    assert.equal(created.response.status, 200);
    const restaurantId = created.body.restaurant.id;
    assert.equal(created.body.restaurant.is_premium, false);

    const ownerUpgrade = await api(`/api/restaurants/${restaurantId}`, {
      method: "PATCH",
      headers: auth(created.body.token, { "Content-Type": "application/json" }),
      body: JSON.stringify({ isPremium: true }),
    });
    assert.equal(ownerUpgrade.response.status, 403);
    const stillFree = await db.from("restaurants").select("is_premium").eq("id", restaurantId).single();
    assert.equal(stillFree.data.is_premium, false);

    const adminLogin = await api("/api/admin-login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "melhadiya10@gmail.com", password: "menunova123" }),
    });
    const adminHeaders = auth(adminLogin.body.token, { "Content-Type": "application/json" });
    const invalidAdminValue = await api(`/api/restaurants/${restaurantId}`, {
      method: "PATCH",
      headers: adminHeaders,
      body: JSON.stringify({ isPremium: "true" }),
    });
    assert.equal(invalidAdminValue.response.status, 400);

    const adminUpgrade = await api(`/api/restaurants/${restaurantId}`, {
      method: "PATCH",
      headers: adminHeaders,
      body: JSON.stringify({ isPremium: true }),
    });
    assert.equal(adminUpgrade.response.status, 200);
    assert.equal(adminUpgrade.body.restaurant.is_premium, true);
    await db.from("restaurants").delete().eq("id", restaurantId);
  });

  test("self-service mode controls waiter calls and order status workflow", async () => {
    const created = await api("/api/restaurants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Collection Cafe",
        owner: "Collection Owner",
        email: "collection@example.com",
        password: "collection-pass",
        serviceMode: "self_service",
      }),
    });
    assert.equal(created.response.status, 200);
    const id = created.body.restaurant.id;
    assert.equal(created.body.restaurant.service_mode, "self_service");
    await db.from("menus").upsert({
      restaurant_id: id,
      foods: [{ id: "soup-self-service-test", name: "Soup", price: 100 }],
    }, { onConflict: "restaurant_id" });
    await db.from("tables").insert({
      id: "self-service-test-table-12",
      restaurant_id: id,
      table_number: 12,
      name: "Table 12",
      capacity: 4,
    });
    const waiterId = "EMP-self-service-waiter";
    const kitchenId = "EMP-self-service-kitchen";
    for (const member of [
      { id: waiterId, name: "Self Service Waiter", role: "Waiter", pin: "123456", assigned_table_ids: ["self-service-test-table-12"] },
      { id: kitchenId, name: "Self Service Kitchen", role: "Kitchen", pin: "654321" },
    ]) {
      const saved = await api(`/api/staff/${id}`, {
        method: "POST",
        headers: auth(created.body.token, { "Content-Type": "application/json" }),
        body: JSON.stringify({ member }),
      });
      assert.equal(saved.response.status, 200);
    }
    const waiterLogin = await api(`/api/staff/${id}/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ staffId: waiterId, pin: "123456" }),
    });
    const kitchenLogin = await api(`/api/staff/${id}/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ staffId: kitchenId, pin: "654321" }),
    });
    assert.equal(waiterLogin.response.status, 200);
    assert.equal(kitchenLogin.response.status, 200);

    const menu = await api(`/api/menu/${id}`);
    assert.equal(menu.response.status, 200);
    assert.equal(menu.body.restaurant.serviceMode, "self_service");

    const waiterCall = await api(`/api/waiter-calls/${id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ table: "12", message: "Help" }),
    });
    assert.equal(waiterCall.response.status, 409);

    const order = await api("/api/order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        restaurantId: id,
        order: { table: "12", items: [{ name: "Soup", price: 100 }], total: 100 },
      }),
    });
    assert.equal(order.response.status, 200);

    const publicOrder = await api(`/api/order/${id}/${order.body.orderId}`);
    assert.equal(publicOrder.body.order.status, "pending");
    assert.equal(publicOrder.body.order.table, "12");

    const statuses = [
      ["ACCEPTED", "accepted", waiterLogin.body.token],
      ["Preparing", "preparing", kitchenLogin.body.token],
      ["Ready for Collection", "ready_for_collection", kitchenLogin.body.token],
      ["COLLECTED", "collected", waiterLogin.body.token],
    ];
    for (const [status, expectedStatus, token] of statuses) {
      const updated = await api(`/api/orders/${id}/${order.body.orderId}`, {
        method: "PUT",
        headers: auth(token, { "Content-Type": "application/json" }),
        body: JSON.stringify({ status }),
      });
      assert.equal(updated.response.status, 200);
      const current = await api(`/api/order/${id}/${order.body.orderId}`);
      assert.equal(current.body.order.status, expectedStatus);
    }

    const invalid = await api(`/api/orders/${id}/${order.body.orderId}`, {
      method: "PUT",
      headers: auth(created.body.token, { "Content-Type": "application/json" }),
      body: JSON.stringify({ status: "completed" }),
    });
    assert.equal(invalid.response.status, 400);

    const cancellableOrder = await api("/api/order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        restaurantId: id,
        order: { table: "12", items: [{ name: "Soup", qty: 1 }] },
      }),
    });
    assert.equal(cancellableOrder.response.status, 200);
    const cancelled = await api(`/api/orders/${id}/${cancellableOrder.body.orderId}`, {
      method: "PUT",
      headers: auth(created.body.token, { "Content-Type": "application/json" }),
      body: JSON.stringify({ status: "cancelled" }),
    });
    assert.equal(cancelled.response.status, 200);
    const cancelledOrder = await api(`/api/order/${id}/${cancellableOrder.body.orderId}`);
    assert.equal(cancelledOrder.body.order.status, "cancelled");

    await db.from("orders_new").delete().eq("restaurant_id", id);
    await db.from("tables").delete().eq("id", "self-service-test-table-12");
    await db.from("staff").delete().eq("restaurant_id", id);
    await db.from("menus").delete().eq("restaurant_id", id);
    await db.from("restaurants").delete().eq("id", id);
  });

  test("password reset uses the stored token and rejects reuse", async () => {
    await withEmailCapture(async (emails) => {
      const forgot = await api("/api/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "melhadiya10@gmail.com" }),
      });
      assert.equal(forgot.response.status, 200);
      assert.equal(emails[0].to[0].email, "melhadiya10@gmail.com");
      assert.match(emails[0].htmlContent, /http:\/\/localhost:1576\/reset-password\/[a-f0-9]{64}/);
      assert.equal(forgot.body.token, undefined);
      assert.equal(forgot.body.resetUrl, undefined);
      assert.equal(emails.length, 1);

      const token = resetTokenFromEmail(emails[0]);
      const stored = JSON.parse(fs.readFileSync(dbPath, "utf8"));
      assert.equal(stored.password_resets.at(-1).token, crypto.createHash("sha256").update(token).digest("hex"));
      assert.notEqual(stored.password_resets.at(-1).token, token);
      const verify = await api(`/api/verify-reset-token/${token}`);
      assert.equal(verify.body.success, true);

      const reset = await api("/api/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword: "new-admin-pass" }),
      });
      assert.equal(reset.response.status, 200);

      const reused = await api("/api/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword: "another-pass" }),
      });
      assert.equal(reused.response.status, 400);

      const login = await api("/api/admin-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "melhadiya10@gmail.com", password: "new-admin-pass" }),
      });
      assert.equal(login.response.status, 200);
    });
  });

  test("admin forgot-password returns generic success without sending when account is missing", async () => {
    await withEmailCapture(async (emails) => {
      const result = await api("/api/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "not-registered@example.com" }),
      });

      assert.equal(result.response.status, 200);
      assert.deepEqual(result.body, {
        success: true,
        message: "If that email exists, a reset link was sent.",
      });
      assert.equal(emails.length, 0);
    });
  });

  test("admin forgot-password reports database lookup failures without sending", async () => {
    const originalFrom = db.from;
    const originalConsoleError = console.error;
    const logged = [];
    db.from = (collection) => {
      if (collection !== "admins") return originalFrom(collection);
      return {
        select() { return this; },
        eq() { return this; },
        async maybeSingle() {
          return {
            data: null,
            error: { code: 91, message: "Sensitive database diagnostic should not be logged." },
          };
        },
      };
    };
    console.error = (...args) => logged.push(args);

    try {
      await withEmailCapture(async (emails) => {
        const result = await api("/api/forgot-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: "melhadiya10@gmail.com" }),
        });

        assert.equal(result.response.status, 500);
        assert.deepEqual(result.body, { success: false, message: "Server error." });
        assert.equal(emails.length, 0);
      });
    } finally {
      db.from = originalFrom;
      console.error = originalConsoleError;
    }

    assert.deepEqual(logged, [[
      "forgot-password admin lookup failed:",
      { code: 91 },
    ]]);
  });

  test("admin reset logs sanitized Brevo error details", async () => {
    const apiKey = "integration-test-key";
    const token = "b".repeat(64);
    const responseBody = JSON.stringify({
      code: "invalid_parameter",
      message: `Rejected ${apiKey}; token ${token}; https://example.test/reset-password/${token}`,
    });
    const originalConsoleError = console.error;
    const logged = [];
    console.error = (...args) => logged.push(args);

    try {
      await withEmailCapture(async () => {
        const result = await api("/api/forgot-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: "melhadiya10@gmail.com" }),
        });
        assert.equal(result.response.status, 502);
        assert.equal(result.body.message, "Reset email could not be sent. Please try again later.");
      }, { status: 401, responseBody });
    } finally {
      console.error = originalConsoleError;
    }

    const logText = JSON.stringify(logged);
    assert.match(logText, /invalid_parameter/);
    assert.match(logText, /Rejected/);
    assert.doesNotMatch(logText, new RegExp(apiKey));
    assert.doesNotMatch(logText, new RegExp(token));
    assert.doesNotMatch(logText, /https:\/\/example\.test/);

    const stored = JSON.parse(fs.readFileSync(dbPath, "utf8"));
    assert.equal(stored.password_resets.at(-1).used, true);
  });

  test("restaurant password reset emails a hashed, expiring, single-use token", async () => {
    await withEmailCapture(async (emails) => {
      const unknown = await api("/api/restaurant-forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "not-registered@example.com" }),
      });
      assert.equal(unknown.response.status, 200);
      assert.equal(unknown.body.message, "If an account is registered with that email, a reset link will be sent.");
      assert.equal(emails.length, 0);

      const oldLogin = await api("/api/restaurant-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ restaurantId: demoId, password: "owner1234" }),
      });
      assert.equal(oldLogin.response.status, 200);

      const forgot = await api("/api/restaurant-forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "owner@menunova.local" }),
      });
      assert.equal(forgot.response.status, 200);
      assert.equal(forgot.body.token, undefined);
      assert.equal(forgot.body.resetUrl, undefined);
      assert.equal(emails.length, 1);
      assert.equal(emails[0].to[0].email, "owner@menunova.local");
      assert.match(emails[0].htmlContent, /expires in 30 minutes/);
      assert.match(emails[0].htmlContent, /http:\/\/localhost:1576\/reset-password\/[a-f0-9]{64}/);

      const token = resetTokenFromEmail(emails[0]);
      const stored = JSON.parse(fs.readFileSync(dbPath, "utf8"));
      assert.equal(stored.password_resets.at(-1).token, crypto.createHash("sha256").update(token).digest("hex"));
      assert.notEqual(stored.password_resets.at(-1).token, token);

      const verify = await api(`/api/verify-reset-token/${token}`);
      assert.equal(verify.body.success, true);
      assert.equal(verify.body.accountType, "restaurant");
      assert.equal(verify.body.restaurantId, demoId);

      const expiredToken = "expired-test-reset-token";
      await db.from("password_resets").insert({
        restaurant_id: demoId,
        token: crypto.createHash("sha256").update(expiredToken).digest("hex"),
        expires_at: new Date(Date.now() - 60_000).toISOString(),
        used: false,
      });
      const expired = await api(`/api/verify-reset-token/${expiredToken}`);
      assert.equal(expired.response.status, 400);
      const expiredReset = await api("/api/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: expiredToken, newPassword: "expired-owner-pass" }),
      });
      assert.equal(expiredReset.response.status, 400);
      const invalid = await api("/api/verify-reset-token/not-a-valid-token");
      assert.equal(invalid.response.status, 400);

      const reset = await api("/api/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword: "new-owner-pass" }),
      });
      assert.equal(reset.response.status, 200);

      const reused = await api("/api/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword: "another-owner-pass" }),
      });
      assert.equal(reused.response.status, 400);

      const oldPassword = await api("/api/restaurant-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ restaurantId: demoId, password: "owner1234" }),
      });
      assert.equal(oldPassword.response.status, 401);

      const newPassword = await api("/api/restaurant-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ restaurantId: demoId, password: "new-owner-pass" }),
      });
      assert.equal(newPassword.response.status, 200);
    });
  });

  test("restaurant reset hides account existence and invalidates the token when email delivery fails", async () => {
    await withEmailCapture(async (emails) => {
      const unknown = await api("/api/restaurant-forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "not-registered@example.com" }),
      });
      const failed = await api("/api/restaurant-forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "owner@menunova.local" }),
      });
      assert.equal(emails.length, 1);
      assert.equal(failed.response.status, unknown.response.status);
      assert.equal(failed.body.message, unknown.body.message);
      assert.match(failed.response.headers.get("content-type"), /application\/json/);
      assert.equal(failed.body.success, true);
      assert.equal(failed.body.resetUrl, undefined);
      assert.equal(failed.body.token, undefined);

      const token = resetTokenFromEmail(emails[0]);
      const stored = JSON.parse(fs.readFileSync(dbPath, "utf8"));
      const reset = stored.password_resets.at(-1);
      assert.equal(reset.used, true);
      const invalid = await api(`/api/verify-reset-token/${token}`);
      assert.equal(invalid.response.status, 400);
    }, { status: 500 });
  });

  test("rejects a disallowed browser origin and an oversized body", async () => {
    const denied = await api("/api/health", { headers: { Origin: "https://evil.example" } });
    assert.equal(denied.response.headers.get("access-control-allow-origin"), null);

    const allowed = await api("/api/health", { headers: { Origin: "http://localhost:1576" } });
    assert.equal(allowed.response.headers.get("access-control-allow-origin"), "http://localhost:1576");

    const huge = await api("/api/order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ restaurantId: demoId, order: { note: "x".repeat(2_200_000) } }),
    });
    assert.equal(huge.response.status, 413);
    assert.equal(huge.body.message, "Request is too large.");
  });
});
