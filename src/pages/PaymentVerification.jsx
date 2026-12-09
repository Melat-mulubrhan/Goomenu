import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { BACKEND, authHeaders } from "../lib/config";

const CURRENCY_FORMATTER = new Intl.NumberFormat(undefined, {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const METHOD_LABELS = {
  cbe: "CBE transfer",
  telebirr: "Telebirr",
  bank_transfer: "Bank transfer",
};

function paymentDraft(payment) {
  return {
    reference: payment.transactionReference || "",
    reason: "",
  };
}

async function fetchPendingPayments(restaurantId) {
  const response = await fetch(
    `${BACKEND}/api/payments/${encodeURIComponent(restaurantId)}/pending-manual`,
    { headers: authHeaders() }
  );
  const data = await response.json();
  if (!response.ok || !data?.success || !Array.isArray(data.payments)) {
    throw new Error(data?.message || "Pending payments could not be loaded.");
  }
  return data.payments;
}

export default function PaymentVerification({ embedded = false }) {
  const { restaurantId } = useParams();
  const navigate = useNavigate();
  const [payments, setPayments] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyPaymentId, setBusyPaymentId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadPayments = useCallback(async () => {
    setRefreshing(true);
    setError("");
    try {
      const nextPayments = await fetchPendingPayments(restaurantId);
      setPayments(nextPayments);
      setDrafts((current) => {
        const next = {};
        nextPayments.forEach(({ payment }) => {
          next[payment.id] = current[payment.id] || paymentDraft(payment);
        });
        return next;
      });
    } catch (loadError) {
      console.error("Manual payment review load failed:", loadError);
      setError(loadError.message || "Pending payments could not be loaded.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [restaurantId]);

  useEffect(() => {
    let active = true;
    fetchPendingPayments(restaurantId)
      .then((nextPayments) => {
        if (!active) return;
        setPayments(nextPayments);
        setDrafts((current) => {
          const next = {};
          nextPayments.forEach(({ payment }) => {
            next[payment.id] = current[payment.id] || paymentDraft(payment);
          });
          return next;
        });
      })
      .catch((loadError) => {
        console.error("Manual payment review load failed:", loadError);
        if (active) setError(loadError.message || "Pending payments could not be loaded.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [restaurantId]);

  const updateDraft = (paymentId, field, value) => {
    setDrafts((current) => ({
      ...current,
      [paymentId]: {
        ...(current[paymentId] || { reference: "", reason: "" }),
        [field]: value,
      },
    }));
    setNotice("");
  };

  const performAction = async (item, action) => {
    const draft = drafts[item.payment.id] || paymentDraft(item.payment);
    const reference = draft.reference.trim();
    const reason = draft.reason.trim();
    if (action === "verify" && (!reference || !reason)) {
      setError("Enter the transaction reference and the reason it was matched to external payment records.");
      return;
    }
    if (action === "reject" && !reason) {
      setError("Enter a reason before rejecting this payment.");
      return;
    }
    if (action === "verify" &&
        !window.confirm("Confirm that you manually checked this reference against the appropriate external payment records?")) {
      return;
    }

    setBusyPaymentId(item.payment.id);
    setError("");
    setNotice("");
    try {
      const response = await fetch(
        `${BACKEND}/api/payments/${encodeURIComponent(restaurantId)}/${encodeURIComponent(item.order.id)}/${action === "verify" ? "verify-manual" : "reject-manual"}`,
        {
          method: "POST",
          headers: authHeaders({ "Content-Type": "application/json" }),
          body: JSON.stringify({
            transactionReference: reference,
            reason,
          }),
        }
      );
      const data = await response.json();
      if (!response.ok || !data?.success) {
        throw new Error(data?.message || `Payment could not be ${action === "verify" ? "verified" : "rejected"}.`);
      }
      setNotice(action === "verify"
        ? `Payment for order ${item.order.id} marked paid after manual verification.`
        : `Payment for order ${item.order.id} rejected.`);
      await loadPayments();
    } catch (actionError) {
      console.error("Manual payment action failed:", actionError);
      setError(actionError.message || "Payment action failed. Refresh and try again.");
    } finally {
      setBusyPaymentId("");
    }
  };

  return (
    <main style={styles.page}>
      <header style={styles.header}>
        <div>
          <p style={styles.eyebrow}>PAYMENTS</p>
          <h1 style={styles.title}>Manual payment verification</h1>
          <p style={styles.subtitle}>
            Review CBE, Telebirr, and bank transfer references. This workflow records staff verification; it does not contact or confirm with a bank or payment provider.
          </p>
        </div>
        <div style={styles.headerActions}>
          {!embedded && <button type="button" onClick={() => navigate(-1)} style={styles.backButton}>Back</button>}
          <button type="button" onClick={() => void loadPayments()} disabled={refreshing} style={styles.refreshButton}>
            {refreshing ? "Refreshing…" : "Refresh"}
          </button>
        </div>
      </header>

      <div role="note" style={styles.disclaimer}>
        Before marking a payment as paid, independently compare the submitted reference and amount with your external payment records. Never rely on a screenshot or customer browser message alone.
      </div>
      {error && <p role="alert" style={styles.error}>{error}</p>}
      {notice && <p role="status" style={styles.success}>{notice}</p>}

      {loading ? (
        <p role="status" style={styles.state}>Loading pending payments…</p>
      ) : payments.length === 0 ? (
        <p style={styles.state}>There are no pending manual payments for this restaurant.</p>
      ) : (
        <section aria-label="Pending manual payments" style={styles.list}>
          {payments.map(({ payment, order }) => {
            const draft = drafts[payment.id] || paymentDraft(payment);
            const isBusy = busyPaymentId === payment.id;
            return (
              <article key={payment.id} style={styles.card}>
                <div style={styles.cardHeader}>
                  <div>
                    <p style={styles.orderId}>Order {order.id}</p>
                    <p style={styles.meta}>
                      {METHOD_LABELS[payment.method] || payment.method} · Table {order.table || "—"} · {order.status}
                    </p>
                  </div>
                  <strong style={styles.amount}>
                    {payment.currency} {CURRENCY_FORMATTER.format(payment.amount)}
                  </strong>
                </div>
                <div style={styles.items}>
                  {order.items.map((item, index) => (
                    <span key={`${item.id || item.name || "item"}-${index}`}>
                      {item.name || "Menu item"} × {item.quantity ?? item.qty ?? 1}
                    </span>
                  ))}
                </div>
                <div style={styles.form}>
                  <label style={styles.label}>
                    Transaction reference
                    <input
                      value={draft.reference}
                      maxLength={160}
                      autoComplete="off"
                      onChange={(event) => updateDraft(payment.id, "reference", event.target.value)}
                      placeholder="Reference from payment records"
                      style={styles.input}
                    />
                  </label>
                  <label style={styles.label}>
                    Verification or rejection reason
                    <textarea
                      value={draft.reason}
                      maxLength={500}
                      onChange={(event) => updateDraft(payment.id, "reason", event.target.value)}
                      placeholder="Describe what records you checked, or why this reference was rejected."
                      style={styles.textarea}
                    />
                  </label>
                </div>
                <div style={styles.actions}>
                  <button
                    type="button"
                    disabled={isBusy || refreshing || !draft.reference.trim() || !draft.reason.trim()}
                    onClick={() => void performAction({ payment, order }, "verify")}
                    style={styles.verifyButton}
                  >
                    {isBusy ? "Saving…" : "Confirm as paid"}
                  </button>
                  <button
                    type="button"
                    disabled={isBusy || refreshing || !draft.reason.trim()}
                    onClick={() => void performAction({ payment, order }, "reject")}
                    style={styles.rejectButton}
                  >
                    Reject payment
                  </button>
                </div>
                <p style={styles.auditHint}>Payment status is separate from the order status. Commission is created only after confirmation.</p>
              </article>
            );
          })}
        </section>
      )}
    </main>
  );
}

const styles = {
  page: { minHeight: "100vh", padding: "32px clamp(16px, 4vw, 48px)", background: "#F8FAFC", color: "#172033", fontFamily: "Inter, system-ui, sans-serif" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 20, maxWidth: 1050, margin: "0 auto 20px" },
  eyebrow: { margin: "0 0 6px", color: "#64748B", fontSize: 11, fontWeight: 800, letterSpacing: ".12em" },
  title: { margin: 0, fontSize: "clamp(24px, 4vw, 34px)" },
  subtitle: { maxWidth: 720, color: "#64748B", lineHeight: 1.55 },
  refreshButton: { flexShrink: 0, padding: "9px 14px", border: "1px solid #CBD5E1", borderRadius: 8, background: "#fff", color: "#172033", cursor: "pointer" },
  headerActions: { display: "flex", flexShrink: 0, gap: 8 },
  backButton: { padding: "9px 14px", border: "1px solid #CBD5E1", borderRadius: 8, background: "#fff", color: "#172033", cursor: "pointer" },
  disclaimer: { maxWidth: 1050, margin: "0 auto 16px", padding: 14, borderRadius: 10, border: "1px solid #FCD34D", background: "#FFFBEB", color: "#854D0E", fontSize: 13, lineHeight: 1.5 },
  error: { maxWidth: 1050, margin: "0 auto 12px", color: "#B91C1C" },
  success: { maxWidth: 1050, margin: "0 auto 12px", color: "#047857" },
  state: { maxWidth: 1050, margin: "24px auto", padding: 24, textAlign: "center", color: "#64748B", background: "#fff", borderRadius: 12 },
  list: { display: "grid", gap: 16, maxWidth: 1050, margin: "0 auto" },
  card: { padding: "18px clamp(14px, 3vw, 24px)", background: "#fff", border: "1px solid #E2E8F0", borderRadius: 14, boxShadow: "0 5px 16px rgba(15, 23, 42, .04)" },
  cardHeader: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 14 },
  orderId: { margin: 0, fontSize: 16, fontWeight: 800 },
  meta: { margin: "5px 0 0", color: "#64748B", fontSize: 13, textTransform: "capitalize" },
  amount: { whiteSpace: "nowrap", fontSize: 17 },
  items: { display: "flex", flexWrap: "wrap", gap: 8, margin: "14px 0", color: "#334155", fontSize: 13 },
  form: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 300px), 1fr))", gap: 12 },
  label: { display: "grid", gap: 6, color: "#334155", fontSize: 12, fontWeight: 700 },
  input: { width: "100%", boxSizing: "border-box", padding: "10px 11px", border: "1px solid #CBD5E1", borderRadius: 8, font: "inherit", fontWeight: 400 },
  textarea: { width: "100%", minHeight: 72, boxSizing: "border-box", padding: "10px 11px", resize: "vertical", border: "1px solid #CBD5E1", borderRadius: 8, font: "inherit", fontWeight: 400 },
  actions: { display: "flex", flexWrap: "wrap", gap: 10, marginTop: 14 },
  verifyButton: { padding: "9px 14px", border: 0, borderRadius: 8, background: "#047857", color: "#fff", fontWeight: 700, cursor: "pointer" },
  rejectButton: { padding: "9px 14px", border: "1px solid #FCA5A5", borderRadius: 8, background: "#FEF2F2", color: "#B91C1C", fontWeight: 700, cursor: "pointer" },
  auditHint: { margin: "12px 0 0", color: "#64748B", fontSize: 11 },
};
