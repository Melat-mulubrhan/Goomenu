import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { buildOwnerDashboardStats } from "../../src/lib/ownerDashboardAnalytics.js";

describe("owner dashboard analytics", () => {
  test("counts revenue only from confirmed payments and keeps commission separate", () => {
    const now = new Date(2026, 4, 20, 12, 0, 0);
    const orders = [
      {
        id: "paid-today",
        status: "completed",
        created_at: new Date(2026, 4, 20, 10).toISOString(),
        payment: {
          status: "paid",
          amount: 100,
          confirmedAt: new Date(2026, 4, 20, 11).toISOString(),
          commission: { netAmount: 5.5 },
        },
        items: [{ name: "Doro", quantity: 2, price: 50, category: "Mains" }],
      },
      {
        id: "pending-today",
        status: "preparing",
        created_at: new Date(2026, 4, 20, 10).toISOString(),
        payment: { status: "pending", amount: 80, commission: { netAmount: 4.4 } },
        items: [{ name: "Shiro", qty: 3, price: 20, category: "Mains" }],
      },
      {
        id: "paid-earlier-this-week",
        status: "ready",
        created_at: new Date(2026, 4, 17, 18).toISOString(),
        payment: {
          status: "paid",
          amount: 40,
          confirmedAt: new Date(2026, 4, 17, 18).toISOString(),
          commission: { netAmount: 2.2 },
        },
        items: [{ name: "Doro", qty: 1, price: 40, category: "Mains" }],
      },
      {
        id: "paid-last-month",
        status: "completed",
        created_at: new Date(2026, 3, 30, 18).toISOString(),
        payment: {
          status: "paid",
          amount: 60,
          confirmedAt: new Date(2026, 3, 30, 18).toISOString(),
          commission: { netAmount: 3.3 },
        },
      },
    ];

    const stats = buildOwnerDashboardStats(orders, { now });

    assert.equal(stats.todayRevenue, 100);
    assert.equal(stats.weekRevenue, 140);
    assert.equal(stats.monthRevenue, 140);
    assert.equal(stats.totalOrders, 4);
    assert.equal(stats.todayOrders, 2);
    assert.equal(stats.completedOrders, 2);
    assert.equal(stats.pendingPaymentCount, 1);
    assert.equal(stats.pendingPaymentAmount, 80);
    assert.equal(stats.confirmedPaymentCount, 3);
    assert.equal(stats.confirmedPaymentAmount, 200);
    assert.equal(stats.commissionAmount, 11);
    assert.equal(stats.avgOrderValue, 70);
  });

  test("handles refunded payments and legacy item quantity fields without counting cancelled items", () => {
    const stats = buildOwnerDashboardStats([
      {
        id: "partially-refunded",
        status: "assigned",
        created_at: "2026-05-20T09:00:00.000Z",
        payment: {
          status: "refunded",
          amount: 100,
          refundedAmount: 25,
          confirmedAt: "2026-05-20T09:00:00.000Z",
          commission: { amount: 5.5 },
        },
        items: [{ name: "Coffee", qty: 2, price: 50, category: "Drinks" }],
      },
      {
        id: "cancelled",
        status: "cancelled",
        created_at: "2026-05-20T10:00:00.000Z",
        payment: { status: "pending", amount: 20 },
        items: [{ name: "Coffee", quantity: 10, price: 2 }],
      },
      {
        id: "unpaid",
        status: "pending",
        total: 999,
        created_at: "2026-05-20T11:00:00.000Z",
        payment: { status: "failed", amount: 999 },
      },
    ], { now: new Date("2026-05-20T12:00:00.000Z") });

    assert.equal(stats.todayRevenue, 75);
    assert.equal(stats.completedOrders, 0);
    assert.deepEqual(stats.mostOrdered, [{ name: "Coffee", count: 2 }]);
    assert.equal(stats.pendingPaymentCount, 1);
    assert.equal(stats.commissionAmount, 5.5);
  });
});
