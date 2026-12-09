import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  applyProviderVerification,
  confirmCashPayment,
  confirmManualPayment,
  createPendingPayment,
  refundPayment,
} from "../../server/paymentService.js";

const owner = { id: "restaurant-a", role: "owner", name: "Restaurant owner" };

describe("payment foundation", () => {
  test("cash starts pending and confirmation accrues a single 5.5 percent commission", () => {
    const pending = createPendingPayment({
      restaurantId: "restaurant-a",
      orderId: "order-a",
      method: "cash",
      amount: 125,
      now: "2026-01-01T00:00:00.000Z",
    });
    assert.equal(pending.status, "pending");
    assert.equal(pending.commission, null);

    const paid = confirmCashPayment(pending, { actor: owner, now: "2026-01-01T00:05:00.000Z" });
    assert.equal(paid.status, "paid");
    assert.equal(paid.confirmed_at, "2026-01-01T00:05:00.000Z");
    assert.equal(paid.confirmed_by.id, "restaurant-a");
    assert.equal(paid.commission.rate, 0.055);
    assert.equal(paid.commission.amount, 6.88);
    assert.throws(() => confirmCashPayment(paid, { actor: owner }), /no longer pending/i);
  });

  test("Chapa accepts only matching server-verified success and duplicate callbacks are idempotent", () => {
    const pending = createPendingPayment({
      restaurantId: "restaurant-a",
      orderId: "order-chapa",
      method: "chapa",
      amount: 200,
    });
    assert.throws(
      () => applyProviderVerification(pending, {
        verified: false,
        status: "success",
        transactionReference: "tx-chapa-1",
        amount: 200,
        currency: "ETB",
      }),
      /server-verified/i
    );
    assert.throws(
      () => applyProviderVerification(pending, {
        verified: true,
        status: "success",
        transactionReference: "tx-chapa-1",
        amount: 199,
        currency: "ETB",
      }),
      /did not match/i
    );

    const verification = {
      verified: true,
      status: "success",
      transactionReference: "tx-chapa-1",
      amount: 200,
      currency: "ETB",
    };
    const result = applyProviderVerification(pending, verification, { now: "2026-01-01T00:10:00.000Z" });
    assert.equal(result.payment.status, "paid");
    assert.equal(result.payment.commission.amount, 11);
    assert.equal(result.payment.transaction_reference, "tx-chapa-1");

    const duplicate = applyProviderVerification(result.payment, verification);
    assert.equal(duplicate.duplicate, true);
    assert.equal(duplicate.payment.commission.id, result.payment.commission.id);
  });

  test("failed online payments do not accrue commission and duplicate failure callbacks are ignored", () => {
    const pending = createPendingPayment({
      restaurantId: "restaurant-a",
      orderId: "order-failed",
      method: "chapa",
      amount: 40,
    });
    const failedResult = applyProviderVerification(pending, {
      verified: true,
      status: "failed",
      transactionReference: "tx-failed-1",
    });
    assert.equal(failedResult.payment.status, "failed");
    assert.equal(failedResult.payment.commission, null);
    const duplicate = applyProviderVerification(failedResult.payment, {
      verified: true,
      status: "failed",
      transactionReference: "tx-failed-1",
    });
    assert.equal(duplicate.duplicate, true);
    assert.equal(duplicate.payment.audit.length, failedResult.payment.audit.length);
  });

  test("manual transfer verification requires an actor, reference, and reason", () => {
    const pending = createPendingPayment({
      restaurantId: "restaurant-a",
      orderId: "order-cbe",
      method: "cbe",
      amount: 80,
    });
    assert.throws(
      () => confirmManualPayment(pending, { actor: owner, transactionReference: "ref-1" }),
      /reference and verification reason/i
    );
    const paid = confirmManualPayment(pending, {
      actor: { id: "manager-1", role: "manager", name: "Manager" },
      transactionReference: "CBE-REF-01",
      reason: "Matched the bank statement",
    });
    assert.equal(paid.status, "paid");
    assert.equal(paid.commission.amount, 4.4);
    assert.equal(paid.audit.at(-1).reason, "Matched the bank statement");
  });

  test("refunds require a reason and unique reference and proportionally adjust commission", () => {
    const paid = confirmCashPayment(createPendingPayment({
      restaurantId: "restaurant-a",
      orderId: "order-refund",
      method: "cash",
      amount: 100,
    }), { actor: owner });
    assert.throws(
      () => refundPayment(paid, { actor: owner, refundReference: "refund-1" }),
      /reference and reason/i
    );

    const partial = refundPayment(paid, {
      actor: owner,
      refundReference: "refund-1",
      reason: "Returned one item",
      amount: 50,
    });
    assert.equal(partial.status, "partially_refunded");
    assert.equal(partial.commission.reversedAmount, 2.75);
    assert.equal(partial.commission.netAmount, 2.75);
    assert.throws(
      () => refundPayment(partial, {
        actor: owner,
        refundReference: "refund-1",
        reason: "Duplicate return",
      }),
      /already recorded/i
    );
    const final = refundPayment(partial, {
      actor: owner,
      refundReference: "refund-2",
      reason: "Returned remaining item",
    });
    assert.equal(final.status, "refunded");
    assert.equal(final.commission.status, "reversed");
    assert.equal(final.commission.netAmount, 0);
  });
});
