import crypto from "crypto";

export const PAYMENT_CURRENCY = "ETB";
export const COMMISSION_RATE = 0.055;
export const PAYMENT_METHODS = ["cash", "chapa", "cbe", "telebirr", "bank_transfer"];

const ONLINE_METHODS = new Set(["chapa", "cbe", "telebirr", "bank_transfer"]);

function roundAmount(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function paymentError(message, code = "INVALID_PAYMENT") {
  return Object.assign(new Error(message), { code, status: 400 });
}

function commissionFor(payment, now) {
  const amount = roundAmount(payment.amount * COMMISSION_RATE);
  return {
    id: `COM-${crypto.createHash("sha256").update(payment.id).digest("hex")}`,
    rate: COMMISSION_RATE,
    baseAmount: payment.amount,
    amount,
    currency: payment.currency,
    status: "accrued",
    reversedAmount: 0,
    netAmount: amount,
    accruedAt: now,
  };
}

export function normalizePaymentMethod(method = "cash") {
  const normalized = String(method || "cash").trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (!PAYMENT_METHODS.includes(normalized)) {
    throw paymentError("Unsupported payment method.");
  }
  return normalized;
}

export function createPendingPayment({ restaurantId, orderId, method, amount, currency = PAYMENT_CURRENCY, now = new Date().toISOString() }) {
  const normalizedMethod = normalizePaymentMethod(method);
  const paymentId = `PMT-${crypto.createHash("sha256")
    .update(`${restaurantId}:${orderId}`)
    .digest("hex")}`;
  const normalizedAmount = roundAmount(amount);
  if (!Number.isFinite(normalizedAmount) || normalizedAmount <= 0) {
    throw paymentError("Payment amount must be greater than zero.");
  }

  return {
    _id: paymentId,
    id: paymentId,
    restaurant_id: String(restaurantId),
    order_id: String(orderId),
    method: normalizedMethod,
    amount: normalizedAmount,
    currency: String(currency).toUpperCase(),
    status: "pending",
    transaction_reference: null,
    created_at: now,
    updated_at: now,
    confirmed_at: null,
    confirmed_by: null,
    commission: null,
    refunds: [],
    audit: [{ action: "created", actor_id: null, actor_role: "customer", at: now }],
  };
}

export function paymentSummary(payment, {
  includeCommission = false,
  includeAudit = false,
  includeReference = true,
  includeActor = false,
} = {}) {
  if (!payment) return null;
  return {
    id: payment.id,
    method: payment.method,
    amount: payment.amount,
    currency: payment.currency,
    status: payment.status,
    ...(includeReference && payment.transaction_reference
      ? { transactionReference: payment.transaction_reference }
      : {}),
    createdAt: payment.created_at,
    updatedAt: payment.updated_at,
    confirmedAt: payment.confirmed_at,
    ...(includeActor ? { confirmedBy: payment.confirmed_by } : {}),
    ...(payment.rejected_at ? { rejectedAt: payment.rejected_at } : {}),
    ...(payment.rejection_reason ? { rejectionReason: payment.rejection_reason } : {}),
    ...(includeActor && payment.rejected_by ? { rejectedBy: payment.rejected_by } : {}),
    refundedAmount: payment.refunded_amount || 0,
    ...(includeCommission ? { commission: payment.commission } : {}),
    ...(includeAudit ? { refunds: payment.refunds || [], audit: payment.audit || [] } : {}),
  };
}

function confirmedPayment(payment, { actor, transactionReference = null, reason = null, now }) {
  const commission = payment.amount > 0 ? commissionFor(payment, now) : null;
  const auditEntry = {
    action: "confirmed",
    actor_id: actor.id,
    actor_role: actor.role,
    at: now,
    ...(reason ? { reason } : {}),
    ...(transactionReference ? { transaction_reference: transactionReference } : {}),
  };
  return {
    ...payment,
    status: "paid",
    transaction_reference: transactionReference,
    updated_at: now,
    confirmed_at: now,
    confirmed_by: actor,
    commission,
    audit: [...(payment.audit || []), auditEntry],
  };
}

export function confirmCashPayment(payment, { actor, now = new Date().toISOString() }) {
  if (!payment || payment.method !== "cash") {
    throw paymentError("Only cash payments can be confirmed as cash.", "PAYMENT_METHOD_MISMATCH");
  }
  if (payment.status !== "pending") {
    throw paymentError("This payment is no longer pending.", "PAYMENT_NOT_PENDING");
  }
  return confirmedPayment(payment, { actor, now });
}

export function confirmManualPayment(payment, { actor, transactionReference, reason, now = new Date().toISOString() }) {
  if (!payment || !ONLINE_METHODS.has(payment.method) || payment.method === "chapa") {
    throw paymentError("This payment method requires its own provider verification.", "PROVIDER_VERIFICATION_REQUIRED");
  }
  const reference = typeof transactionReference === "string" ? transactionReference.trim() : "";
  const verificationReason = typeof reason === "string" ? reason.trim() : "";
  if (!reference || reference.length > 160 || !verificationReason || verificationReason.length > 500) {
    throw paymentError("A transaction reference and verification reason are required.");
  }
  if (payment.status !== "pending") {
    throw paymentError("This payment is no longer pending.", "PAYMENT_NOT_PENDING");
  }
  return confirmedPayment(payment, {
    actor,
    transactionReference: reference,
    reason: verificationReason,
    now,
  });
}

export function rejectManualPayment(payment, { actor, transactionReference = "", reason, now = new Date().toISOString() }) {
  if (!payment || !ONLINE_METHODS.has(payment.method) || payment.method === "chapa") {
    throw paymentError("This payment method cannot use manual verification.", "PROVIDER_VERIFICATION_REQUIRED");
  }
  const rejectionReason = typeof reason === "string" ? reason.trim() : "";
  const reference = typeof transactionReference === "string" ? transactionReference.trim() : "";
  if (!rejectionReason || rejectionReason.length > 500 || reference.length > 160) {
    throw paymentError("A rejection reason is required and the transaction reference must be valid.");
  }
  if (payment.status !== "pending") {
    throw paymentError("This payment is no longer pending.", "PAYMENT_NOT_PENDING");
  }
  return {
    ...payment,
    status: "rejected",
    transaction_reference: reference || payment.transaction_reference || null,
    updated_at: now,
    rejected_at: now,
    rejected_by: actor,
    rejection_reason: rejectionReason,
    audit: [
      ...(payment.audit || []),
      {
        action: "rejected",
        actor_id: actor.id,
        actor_role: actor.role,
        transaction_reference: reference || payment.transaction_reference || null,
        reason: rejectionReason,
        at: now,
      },
    ],
  };
}

export function applyProviderVerification(payment, verification, { now = new Date().toISOString() } = {}) {
  const reference = typeof verification?.transactionReference === "string"
    ? verification.transactionReference.trim()
    : "";
  const providerStatus = String(verification?.status || "").toLowerCase();
  if (payment?.status === "paid" && reference && payment.transaction_reference === reference) {
    return { payment, duplicate: true };
  }
  if (payment?.status === "failed" && reference && payment.transaction_reference === reference &&
      verification?.verified === true && providerStatus === "failed") {
    return { payment, duplicate: true };
  }
  if (!payment || payment.method !== "chapa") {
    throw paymentError("Provider verification is only supported for Chapa payments.", "PAYMENT_METHOD_MISMATCH");
  }
  if (payment.status !== "pending") {
    throw paymentError("This payment is no longer pending.", "PAYMENT_NOT_PENDING");
  }
  if (verification?.verified !== true || !reference || reference.length > 160) {
    throw paymentError("A server-verified provider result is required.", "UNVERIFIED_PROVIDER_RESULT");
  }

  if (providerStatus === "failed") {
    return {
      payment: {
        ...payment,
        status: "failed",
        transaction_reference: reference,
        updated_at: now,
        audit: [
          ...(payment.audit || []),
          { action: "failed", actor_id: "chapa", actor_role: "provider", at: now, transaction_reference: reference },
        ],
      },
      duplicate: false,
    };
  }

  if (providerStatus !== "success" ||
      !Number.isFinite(Number(verification.amount)) ||
      roundAmount(verification.amount) !== roundAmount(payment.amount) ||
      String(verification.currency || "").toUpperCase() !== payment.currency) {
    throw paymentError("Provider verification did not match the payment amount and currency.", "PROVIDER_RESULT_MISMATCH");
  }

  return {
    payment: confirmedPayment(payment, {
      actor: { id: "chapa", role: "provider" },
      transactionReference: reference,
      now,
    }),
    duplicate: false,
  };
}

export function refundPayment(payment, {
  actor,
  reason,
  refundReference,
  amount,
  now = new Date().toISOString(),
}) {
  const refundReason = typeof reason === "string" ? reason.trim() : "";
  const reference = typeof refundReference === "string" ? refundReference.trim() : "";
  if (!refundReason || refundReason.length > 500 || !reference || reference.length > 160) {
    throw paymentError("A refund reference and reason are required.");
  }
  if (!payment || !["paid", "partially_refunded"].includes(payment.status)) {
    throw paymentError("Only paid payments can be refunded.", "PAYMENT_NOT_REFUNDABLE");
  }
  if ((payment.refunds || []).some((refund) => refund.reference === reference)) {
    throw paymentError("This refund was already recorded.", "DUPLICATE_REFUND");
  }

  const refundedAmount = roundAmount(payment.refunded_amount || 0);
  const remaining = roundAmount(payment.amount - refundedAmount);
  const refundAmount = amount === undefined ? remaining : roundAmount(amount);
  if (!Number.isFinite(refundAmount) || refundAmount <= 0 || refundAmount > remaining) {
    throw paymentError("Refund amount must be greater than zero and no more than the remaining balance.");
  }

  const nextRefundedAmount = roundAmount(refundedAmount + refundAmount);
  const commissionAmount = payment.commission?.amount || 0;
  const targetReversal = commissionAmount
    ? roundAmount(commissionAmount * nextRefundedAmount / payment.amount)
    : 0;
  const reversal = roundAmount(targetReversal - (payment.commission?.reversedAmount || 0));
  const fullyRefunded = nextRefundedAmount >= payment.amount;
  const refund = {
    id: `RFD-${crypto.createHash("sha256")
      .update(`${payment.id}:${reference}`)
      .digest("hex")}`,
    reference,
    amount: refundAmount,
    currency: payment.currency,
    reason: refundReason,
    created_at: now,
    created_by: actor,
    commission_reversal: reversal,
  };

  return {
    ...payment,
    status: fullyRefunded ? "refunded" : "partially_refunded",
    refunded_amount: nextRefundedAmount,
    updated_at: now,
    refunds: [...(payment.refunds || []), refund],
    commission: payment.commission
      ? {
        ...payment.commission,
        reversedAmount: targetReversal,
        netAmount: roundAmount(commissionAmount - targetReversal),
        status: fullyRefunded ? "reversed" : "adjusted",
      }
      : null,
    audit: [
      ...(payment.audit || []),
      {
        action: "refund",
        actor_id: actor.id,
        actor_role: actor.role,
        reason: refundReason,
        amount: refundAmount,
        reference,
        at: now,
      },
    ],
  };
}
