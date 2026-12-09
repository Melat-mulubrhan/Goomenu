import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  createAuthAwareFetch,
  createSessionExpiredHandler,
  SESSION_EXPIRED_MESSAGE,
} from "../../src/lib/dashboardAuth.js";

function createStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
}

function createOwnerExpiryHandler() {
  const localStorage = createStorage({
    ownerLoggedIn: "true",
    rememberedRestaurant: '{"id":"hana"}',
    currentUser: '{"role":"owner"}',
  });
  const sessionStorage = createStorage({
    authToken: "invalid-or-expired",
    ownerLoggedIn: "true",
    ownerRestaurantId: "hana",
  });
  const navigations = [];
  let cleared = 0;
  const handler = createSessionExpiredHandler({
    clearAuth: () => {
      cleared += 1;
      sessionStorage.removeItem("authToken");
    },
    localStorage,
    sessionStorage,
    navigate: (...args) => navigations.push(args),
    restaurantId: "hana",
    isAdmin: false,
  });
  return { handler, localStorage, sessionStorage, navigations, getCleared: () => cleared };
}

describe("owner dashboard authentication expiry", () => {
  for (const [label, body] of [
    ["expired", { message: "Authentication required." }],
    ["invalid", { message: "Authentication required." }],
  ]) {
    test(`clears and redirects after an ${label} token receives 401`, async () => {
      let requests = 0;
      const state = createOwnerExpiryHandler();
      const dashboardFetch = createAuthAwareFetch(async () => {
        requests += 1;
        return new Response(JSON.stringify(body), { status: 401 });
      }, state.handler);

      const response = await dashboardFetch("/api/private");
      assert.equal(response.status, 401);
      state.handler();

      assert.equal(state.getCleared(), 1);
      assert.equal(state.sessionStorage.getItem("authToken"), null);
      assert.equal(state.localStorage.getItem("ownerLoggedIn"), null);
      assert.equal(state.sessionStorage.getItem("ownerRestaurantId"), null);
      assert.equal(state.sessionStorage.getItem("ownerAuthMessage"), SESSION_EXPIRED_MESSAGE);
      assert.deepEqual(state.navigations, [[
        "/owner-login/hana",
        { replace: true },
      ]]);

      await assert.rejects(dashboardFetch("/api/private"), /Further API requests are blocked/);
      assert.equal(requests, 1);
    });
  }

  test("does not clear authentication or retry after a network error", async () => {
    const state = createOwnerExpiryHandler();
    const networkError = new Error("Network unavailable");
    let requests = 0;
    const dashboardFetch = createAuthAwareFetch(async () => {
      requests += 1;
      throw networkError;
    }, state.handler);

    await assert.rejects(dashboardFetch("/api/private"), networkError);
    assert.equal(state.getCleared(), 0);
    assert.equal(requests, 1);
    assert.deepEqual(state.navigations, []);
  });

  test("does not clear authentication on server errors", async () => {
    const state = createOwnerExpiryHandler();
    const dashboardFetch = createAuthAwareFetch(
      async () => new Response("Server error", { status: 500 }),
      state.handler
    );

    const response = await dashboardFetch("/api/private");
    assert.equal(response.status, 500);
    assert.equal(state.getCleared(), 0);
    assert.deepEqual(state.navigations, []);
  });

  test("does not treat a 401 for incorrect credentials as session expiry", async () => {
    const state = createOwnerExpiryHandler();
    const responses = [
      new Response(JSON.stringify({ message: "Current password is incorrect." }), { status: 401 }),
      new Response(JSON.stringify({ success: true }), { status: 200 }),
    ];
    const dashboardFetch = createAuthAwareFetch(async () => responses.shift(), state.handler);

    assert.equal((await dashboardFetch("/api/owner-change-password")).status, 401);
    assert.equal((await dashboardFetch("/api/owner-change-password")).status, 200);
    assert.equal(state.getCleared(), 0);
    assert.deepEqual(state.navigations, []);
  });

  test("keeps admin expiry on the admin login route", () => {
    const localStorage = createStorage({
      isAdmin: "true",
      ownerLoggedIn: "true",
      adminEmail: "admin@example.test",
    });
    const sessionStorage = createStorage({ authToken: "expired-admin-token" });
    const navigations = [];
    const handler = createSessionExpiredHandler({
      clearAuth: () => sessionStorage.removeItem("authToken"),
      localStorage,
      sessionStorage,
      navigate: (...args) => navigations.push(args),
      restaurantId: "hana",
      isAdmin: true,
    });

    handler();

    assert.equal(localStorage.getItem("isAdmin"), null);
    assert.equal(localStorage.getItem("ownerLoggedIn"), null);
    assert.deepEqual(navigations, [["/admin-login", { replace: true }]]);
  });

  test("allows successful authenticated responses without clearing the session", async () => {
    const state = createOwnerExpiryHandler();
    const dashboardFetch = createAuthAwareFetch(
      async () => new Response(JSON.stringify({ success: true }), { status: 200 }),
      state.handler
    );

    const response = await dashboardFetch("/api/private");
    assert.equal(response.status, 200);
    assert.equal(state.getCleared(), 0);
  });
});
