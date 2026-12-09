import assert from "node:assert/strict";
import { test } from "node:test";
import { getCartItems, startMenuPolling } from "../../src/lib/menuPolling.js";

const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

test("menu polling skips hidden tabs, prevents overlapping requests, and cleans up", async () => {
  const listeners = new Map();
  const documentRef = {
    visibilityState: "visible",
    addEventListener: (name, listener) => listeners.set(name, listener),
    removeEventListener: (name, listener) => {
      if (listeners.get(name) === listener) listeners.delete(name);
    },
  };
  let releaseRequest;
  let requestCount = 0;
  const refresh = () => {
    requestCount += 1;
    if (requestCount === 1) return new Promise((resolve) => { releaseRequest = resolve; });
    return Promise.resolve();
  };

  const stop = startMenuPolling(refresh, 20, documentRef);
  try {
    await wait(55);
    assert.equal(requestCount, 1, "a slow refresh is not overlapped by interval ticks");

    releaseRequest();
    await wait(30);
    assert.ok(requestCount > 1, "polling resumes after the prior request completes");

    documentRef.visibilityState = "hidden";
    const countWhileHidden = requestCount;
    await wait(45);
    assert.equal(requestCount, countWhileHidden, "hidden tabs do not poll");

    documentRef.visibilityState = "visible";
    listeners.get("visibilitychange")();
    await wait(0);
    assert.ok(requestCount > countWhileHidden, "returning to the tab triggers a refresh");
  } finally {
    stop();
  }
  assert.equal(listeners.size, 0, "cleanup removes the visibility listener");
  const countAfterCleanup = requestCount;
  await wait(45);
  assert.equal(requestCount, countAfterCleanup, "cleanup stops future refreshes");
});

test("cart items remain available from snapshots when a refreshed menu removes them", () => {
  const selectedFood = { id: "dish-1", name: "Tibs", price: 250 };
  const snapshots = new Map([["dish-1", selectedFood]]);
  const refreshedFoods = [{ id: "dish-2", name: "Tea", price: 25 }];
  const cart = { "dish-1": 2 };

  assert.deepEqual(getCartItems(refreshedFoods, cart, snapshots), [selectedFood]);
});
