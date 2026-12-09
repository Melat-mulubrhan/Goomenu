import { Router } from "express";
import { db } from "../db.js";
import { authorizeRestaurantRole, getAssignedTables, tableMatchesAssigned } from "../staffAuth.js";
import {
  confirmCashPayment,
  confirmManualPayment,
  paymentSummary,
  rejectManualPayment,
  refundPayment,
} from "../paymentService.js";

const router = Router();

async function loadPaymentAndOrder(restaurantId, orderId, res) {
  const { data: order, error: orderError } = await db.from("orders_new")
    .select("id, restaurant_id, order_data")
    .eq("id", orderId)
    .eq("restaurant_id", restaurantId)
    .maybeSingle();
  if (orderError) throw orderError;
  if (!order) {
    res.status(404).json({ success: false, message: "Order not found." });
    return null;
  }

  const { data: payment, error: paymentError } = await db.from("payment_records")
    .select("*")
    .eq("restaurant_id", restaurantId)
    .eq("order_id", orderId)
    .maybeSingle();
  if (paymentError) throw paymentError;
  if (!payment) {
    res.status(404).json({ success: false, message: "Payment record not found." });
    return null;
  }
  return { order, payment };
}

async function authorizePaymentActor(req, res, restaurantId, order, staffRoles) {
  const access = await authorizeRestaurantRole(req, res, restaurantId, staffRoles);
  if (!access) return null;
  if (access.auth.role === "admin") {
    res.status(403).json({ success: false, message: "Platform administrators cannot confirm restaurant payments." });
    return null;
  }

  if (access.staffRole === "waiter") {
    const assignedWaiter = order.order_data?.assigned_waiter_id ?? order.order_data?.assignedWaiterId;
    if (assignedWaiter != null && String(assignedWaiter) !== String(access.auth.sub)) {
      res.status(403).json({ success: false, message: "This order is assigned to another waiter." });
      return null;
    }
    const tables = await getAssignedTables(restaurantId, access.staff);
    if (!tableMatchesAssigned(order.order_data?.table, tables)) {
      res.status(403).json({ success: false, message: "This order is not for one of your assigned tables." });
      return null;
    }
  }

  const actor = access.auth.role === "owner"
    ? { id: String(access.auth.sub), role: "owner", name: "Restaurant owner" }
    : {
      id: String(access.auth.sub),
      role: access.staffRole,
      name: String(access.staff?.name || "Restaurant staff"),
    };
  return { access, actor };
}

async function savePaymentState(restaurantId, payment, nextPayment) {
  const { data, error } = await db.from("payment_records")
    .update(nextPayment)
    .eq("id", payment.id)
    .eq("restaurant_id", restaurantId)
    .eq("status", payment.status)
    .eq("updated_at", payment.updated_at)
    .single();
  if (error?.code === "PGRST116") {
    const error = new Error("Payment status changed; refresh and try again.");
    error.status = 409;
    throw error;
  }
  if (error) throw error;
  const saved = data;
  if (saved.commission) {
    const commissionRecord = {
      id: saved.commission.id,
      payment_id: saved.id,
      order_id: saved.order_id,
      restaurant_id: saved.restaurant_id,
      rate: saved.commission.rate,
      base_amount: saved.commission.baseAmount,
      amount: saved.commission.amount,
      reversed_amount: saved.commission.reversedAmount || 0,
      net_amount: saved.commission.netAmount,
      currency: saved.commission.currency,
      status: saved.commission.status,
      accrued_at: saved.commission.accruedAt,
      updated_at: saved.updated_at,
    };
    const { error: commissionError } = await db.from("commission_records")
      .upsert(commissionRecord, { onConflict: "id" });
    if (commissionError) throw commissionError;
  }
  return saved;
}

function respondError(res, error, fallbackMessage) {
  if (error.status === 409 || error.code === "PAYMENT_NOT_PENDING" ||
      error.code === "PAYMENT_NOT_REFUNDABLE" || error.code === "DUPLICATE_REFUND") {
    return res.status(409).json({ success: false, message: error.message });
  }
  if (error.code === "INVALID_PAYMENT" || error.code === "PAYMENT_METHOD_MISMATCH" ||
      error.code === "PROVIDER_VERIFICATION_REQUIRED") {
    return res.status(400).json({ success: false, message: error.message });
  }
  console.error("payment operation:", error);
  return res.status(500).json({ success: false, message: fallbackMessage });
}

router.get("/api/payments/:restaurantId/pending-manual", async (req, res) => {
  const { restaurantId } = req.params;
  try {
    const access = await authorizeRestaurantRole(req, res, restaurantId, ["manager"]);
    if (!access) return;
    if (access.auth.role === "admin") {
      return res.status(403).json({ success: false, message: "Platform administrators cannot review restaurant payments." });
    }

    const { data: payments, error: paymentError } = await db.from("payment_records")
      .select("*")
      .eq("restaurant_id", String(restaurantId))
      .eq("status", "pending")
      .order("created_at", { ascending: false });
    if (paymentError) throw paymentError;
    const pendingManual = (payments || []).filter((payment) =>
      ["cbe", "telebirr", "bank_transfer"].includes(payment.method)
    );
    if (!pendingManual.length) return res.json({ success: true, payments: [] });

    const { data: orders, error: orderError } = await db.from("orders_new")
      .select("id, restaurant_id, order_data, created_at")
      .eq("restaurant_id", String(restaurantId));
    if (orderError) throw orderError;
    const orderById = new Map((orders || []).map((order) => [String(order.id), order]));
    const result = pendingManual.flatMap((payment) => {
      const order = orderById.get(String(payment.order_id));
      if (!order) return [];
      return [{
        payment: paymentSummary(payment, { includeReference: true }),
        order: {
          id: String(order.id),
          status: order.order_data?.status || "pending",
          table: order.order_data?.table ?? null,
          items: Array.isArray(order.order_data?.items) ? order.order_data.items : [],
          total: Number(order.order_data?.total || payment.amount),
          createdAt: order.created_at,
        },
      }];
    });
    return res.json({ success: true, payments: result });
  } catch (error) {
    console.error("manual payment list:", error);
    return res.status(500).json({ success: false, message: "Pending payments could not be loaded." });
  }
});

router.post("/api/payments/:restaurantId/:orderId/confirm-cash", async (req, res) => {
  const { restaurantId, orderId } = req.params;
  try {
    const loaded = await loadPaymentAndOrder(restaurantId, orderId, res);
    if (!loaded) return;
    const authorized = await authorizePaymentActor(req, res, restaurantId, loaded.order, ["manager", "waiter"]);
    if (!authorized) return;
    const nextPayment = confirmCashPayment(loaded.payment, {
      actor: authorized.actor,
    });
    const saved = await savePaymentState(restaurantId, loaded.payment, nextPayment);
    return res.json({ success: true, payment: paymentSummary(saved, {
      includeCommission: authorized.access.auth.role === "owner",
      includeActor: true,
    }) });
  } catch (error) {
    return respondError(res, error, "Cash payment could not be confirmed.");
  }
});

router.post("/api/payments/:restaurantId/:orderId/verify-manual", async (req, res) => {
  const { restaurantId, orderId } = req.params;
  try {
    const loaded = await loadPaymentAndOrder(restaurantId, orderId, res);
    if (!loaded) return;
    const authorized = await authorizePaymentActor(req, res, restaurantId, loaded.order, ["manager"]);
    if (!authorized) return;
    const nextPayment = confirmManualPayment(loaded.payment, {
      actor: authorized.actor,
      transactionReference: req.body?.transactionReference,
      reason: req.body?.reason,
    });
    const saved = await savePaymentState(restaurantId, loaded.payment, nextPayment);
    return res.json({ success: true, payment: paymentSummary(saved, {
      includeCommission: authorized.access.auth.role === "owner",
      includeActor: true,
    }) });
  } catch (error) {
    return respondError(res, error, "Payment could not be verified.");
  }
});

router.post("/api/payments/:restaurantId/:orderId/reject-manual", async (req, res) => {
  const { restaurantId, orderId } = req.params;
  try {
    const loaded = await loadPaymentAndOrder(restaurantId, orderId, res);
    if (!loaded) return;
    const authorized = await authorizePaymentActor(req, res, restaurantId, loaded.order, ["manager"]);
    if (!authorized) return;
    const nextPayment = rejectManualPayment(loaded.payment, {
      actor: authorized.actor,
      transactionReference: req.body?.transactionReference,
      reason: req.body?.reason,
    });
    const saved = await savePaymentState(restaurantId, loaded.payment, nextPayment);
    return res.json({ success: true, payment: paymentSummary(saved, {
      includeActor: true,
      includeReference: true,
    }) });
  } catch (error) {
    return respondError(res, error, "Payment could not be rejected.");
  }
});

router.post("/api/payments/:restaurantId/:orderId/refund", async (req, res) => {
  const { restaurantId, orderId } = req.params;
  try {
    const loaded = await loadPaymentAndOrder(restaurantId, orderId, res);
    if (!loaded) return;
    const authorized = await authorizePaymentActor(req, res, restaurantId, loaded.order, ["manager"]);
    if (!authorized) return;
    if (loaded.payment.method === "chapa") {
      return res.status(503).json({
        success: false,
        message: "Chapa refunds require a configured provider refund integration.",
      });
    }
    const nextPayment = refundPayment(loaded.payment, {
      actor: authorized.actor,
      amount: req.body?.amount,
      reason: req.body?.reason,
      refundReference: req.get("Idempotency-Key"),
    });
    const saved = await savePaymentState(restaurantId, loaded.payment, nextPayment);
    return res.json({ success: true, payment: paymentSummary(saved, {
      includeCommission: true,
      includeAudit: true,
      includeActor: true,
    }) });
  } catch (error) {
    return respondError(res, error, "Payment refund could not be recorded.");
  }
});

export default router;
