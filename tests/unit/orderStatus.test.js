import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  getWaiterOrderStatusNotification,
  normalizeOrderStatus,
} from "../../src/utils/orderStatus.js";

describe("order status normalization and waiter notifications", () => {
  test("normalizes legacy assigned and kitchen statuses", () => {
    assert.equal(normalizeOrderStatus("assigned"), "accepted");
    assert.equal(normalizeOrderStatus("cooking"), "preparing");
    assert.equal(normalizeOrderStatus("ready", "self_service"), "ready_for_collection");
  });

  test("notifies only when preparation advances to a ready state", () => {
    assert.equal(getWaiterOrderStatusNotification("preparing", "ready"), "ready");
    assert.equal(getWaiterOrderStatusNotification("preparing", "ready_for_collection"), "ready");
    assert.equal(getWaiterOrderStatusNotification("accepted", "ready"), "ready");
    assert.equal(getWaiterOrderStatusNotification("assigned", "preparing"), null);
    assert.equal(getWaiterOrderStatusNotification("ready", "ready"), null);
  });
});
