import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { BACKEND, authHeaders, clearAuth } from "../lib/config";
import { normalizeOrderStatus } from "../utils/orderStatus";

const NEXT_STATUS = {
  accepted: { value: "preparing", label: "Start Preparing" },
  preparing: { value: "ready_for_collection", label: "Ready for Collection" },
};

const STATUS_LABELS = {
  pending: "Pending",
  accepted: "Accepted",
  preparing: "Preparing",
  ready_for_collection: "Ready for Collection",
  collected: "Collected",
};

export default function KitchenDashboard({ managerMode = false }) {
  const { restaurantId } = useParams();
  const navigate = useNavigate();
  const [restaurant, setRestaurant] = useState(null);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [updating, setUpdating] = useState({});
  const [refreshing, setRefreshing] = useState(false);
  const previousPending = useRef(new Set());

  const loadOrders = useCallback(async () => {
    if (!restaurantId) return;
    try {
      const response = await fetch(`${BACKEND}/api/orders/${encodeURIComponent(restaurantId)}`, {
        headers: authHeaders(),
      });
      const data = await response.json();
      if (response.status === 401 || response.status === 403) {
        setError("Your staff account is not authorized to view these restaurant orders.");
        return;
      }
      if (!response.ok) throw new Error(data.message || "Could not load kitchen orders.");
      setOrders(Array.isArray(data) ? data : []);
      setError("");
    } catch (err) {
      console.error("Kitchen orders load failed:", err);
      setError(err.message || "Could not connect to the kitchen server.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [restaurantId]);

  useEffect(() => {
    if (!restaurantId) return undefined;
    let active = true;
    const loadRestaurant = async () => {
      try {
        const response = await fetch(`${BACKEND}/api/restaurants/${encodeURIComponent(restaurantId)}`);
        const data = await response.json();
        if (active && response.ok) setRestaurant(data);
      } catch (err) {
        console.error("Kitchen restaurant load failed:", err);
      }
    };
    loadRestaurant();
    Promise.resolve().then(() => {
      if (active) return loadOrders();
      return undefined;
    });
    const interval = setInterval(loadOrders, 3000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [restaurantId, loadOrders]);

  useEffect(() => {
    const pending = new Set(orders.filter((order) => normalizeOrderStatus(order.status) === "pending").map((order) => String(order.id)));
    previousPending.current = pending;
  }, [orders]);

  const updateStatus = async (order, status) => {
    setError("");
    setNotice("");
    setUpdating((current) => ({ ...current, [order.id]: true }));
    try {
      const response = await fetch(`${BACKEND}/api/orders/${encodeURIComponent(restaurantId)}/${encodeURIComponent(order.id)}`, {
        method: "PUT",
        headers: authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ status }),
      });
      const data = await response.json();
      if (!response.ok || !data?.success) throw new Error(data.message || "Could not update order status.");
      setNotice(`Order #${order.id} updated to ${String(status).replaceAll("_", " ")}.`);
      await loadOrders();
    } catch (err) {
      setError(err.message || "Could not update order status.");
    } finally {
      setUpdating((current) => ({ ...current, [order.id]: false }));
    }
  };

  const visibleOrders = useMemo(
    () => orders.filter((order) => normalizeOrderStatus(order.status) !== "collected"),
    [orders]
  );

  const logout = () => {
    clearAuth();
    localStorage.removeItem("ownerLoggedIn");
    navigate(managerMode ? `/staff-login/${restaurantId}` : `/owner-login/${restaurantId}`);
  };

  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <div>
          <div style={styles.eyebrow}>{managerMode ? "MENUNOVA ORDERS" : "MENUNOVA KITCHEN"}</div>
          <h1 style={styles.title}>{restaurant?.name || (managerMode ? "Order Management" : "Kitchen Dashboard")}</h1>
          <p style={styles.subtitle}>{managerMode ? "Restaurant order lifecycle and kitchen progress" : "Live preparation queue"}</p>
        </div>
        <div style={styles.headerActions}>
          <button type="button" onClick={logout} style={styles.secondaryButton}>Log out</button>
        </div>
      </header>

      <main style={styles.content}>
        <div style={styles.toolbar}>
          <div>
            <h2 style={styles.sectionTitle}>{managerMode ? "Restaurant Orders" : "Incoming Orders"}</h2>
            <p style={styles.muted}>Orders are synced from the backend every few seconds.</p>
          </div>
          <button type="button" disabled={refreshing} onClick={() => { setRefreshing(true); void loadOrders(); }} style={styles.refreshButton}>
            {refreshing ? "Refreshing…" : "Refresh"}
          </button>
        </div>

        {error && <div role="alert" style={styles.error}>{error}</div>}
        {notice && <div role="status" style={styles.notice}>{notice}</div>}
        {loading ? (
          <div style={styles.empty}>Loading kitchen orders…</div>
        ) : visibleOrders.length === 0 ? (
          <div style={styles.empty}>
            <div style={styles.emptyIcon}>✓</div>
            <strong>No active orders</strong>
            <p style={styles.muted}>New customer orders will appear here automatically.</p>
          </div>
        ) : (
          <div style={styles.grid}>
            {visibleOrders.map((order) => {
              const status = normalizeOrderStatus(order.status);
              const isSelfService = restaurant?.serviceMode === "self_service" || restaurant?.service_mode === "self_service";
              const next = managerMode
                ? ({
                  pending: { value: "accepted", label: "Accept Order" },
                  accepted: { value: "preparing", label: "Start Preparing" },
                  preparing: { value: isSelfService ? "ready_for_collection" : "ready", label: "Mark Ready" },
                  ready: { value: "completed", label: "Mark Served / Completed" },
                  ready_for_collection: { value: "collected", label: "Mark Collected" },
                })[status]
                : (status === "preparing" && !isSelfService
                  ? { value: "ready", label: "Mark Ready" }
                  : NEXT_STATUS[status]);
              const items = Array.isArray(order.items) ? order.items : [];
              return (
                <article key={order.id} style={styles.card}>
                  <div style={styles.cardHeader}>
                    <div>
                      <div style={styles.orderNumber}>ORDER #{String(order.id).slice(0, 6).toUpperCase()}</div>
                      <div style={styles.table}>Table {order.table || "—"}</div>
                    </div>
                    <span style={styles.status}>{STATUS_LABELS[status] || status.replaceAll("_", " ")}</span>
                  </div>
                  {(order.customerName || order.customerPhone) && (
                    <div style={styles.customer}>
                      {order.customerName && <span>Customer: {order.customerName}</span>}
                      {order.customerPhone && <span>Phone: {order.customerPhone}</span>}
                    </div>
                  )}
                  <div style={styles.time}>
                    {order.created_at ? new Date(order.created_at).toLocaleString() : "Time unavailable"}
                  </div>
                  <div style={styles.items}>
                    {items.length > 0 ? items.map((item, index) => (
                      <div key={`${item.id || item.name}-${index}`} style={styles.item}>
                        <span>{item.qty || 1} × {item.name}</span>
                        <span>ETB {(Number(item.price || 0) * Number(item.qty || 1)).toFixed(2)}</span>
                      </div>
                    )) : (
                      <div style={styles.muted}>No item details available.</div>
                    )}
                  </div>
                  <div style={styles.cardFooter}>
                    <strong>Total ETB {Number(order.total || order.totalPrice || 0).toFixed(2)}</strong>
                    <span style={styles.payment}>Payment: {order.payment?.status || order.paymentStatus || "pending"}{order.payment?.method ? ` · ${order.payment.method}` : ""}</span>
                    {next && (
                      <button
                        type="button"
                        disabled={updating[order.id]}
                        onClick={() => updateStatus(order, next.value)}
                        style={styles.primaryButton}
                      >
                        {updating[order.id] ? "Updating…" : next.label}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

const styles = {
  page: { minHeight: "100vh", background: "#FBFAF8", color: "#211A17", fontFamily: "Inter, sans-serif" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 20, padding: "24px clamp(18px, 5vw, 72px)", background: "#211A17", color: "#FBFAF8", flexWrap: "wrap" },
  eyebrow: { color: "#D4AF7A", fontSize: 11, letterSpacing: "0.14em", fontWeight: 700 },
  title: { margin: "8px 0 2px", fontSize: 28, fontFamily: "Fraunces, serif" },
  subtitle: { margin: 0, color: "#C9B9AA", fontSize: 14 },
  headerActions: { display: "flex", gap: 10, flexWrap: "wrap" },
  content: { maxWidth: 1240, margin: "0 auto", padding: "32px clamp(18px, 5vw, 72px)" },
  toolbar: { display: "flex", justifyContent: "space-between", alignItems: "end", gap: 16, marginBottom: 22, flexWrap: "wrap" },
  sectionTitle: { margin: 0, fontSize: 24 },
  muted: { color: "#76685D", fontSize: 13, margin: "6px 0 0" },
  grid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))", gap: 18 },
  card: { background: "#FFFFFF", border: "1px solid #E8DFD8", borderRadius: 16, padding: 20, boxShadow: "0 8px 24px rgba(67,40,22,0.08)" },
  cardHeader: { display: "flex", justifyContent: "space-between", gap: 12, alignItems: "start" },
  orderNumber: { color: "#9A6A45", fontWeight: 800, letterSpacing: "0.05em", fontSize: 13 },
  table: { fontSize: 21, fontWeight: 700, marginTop: 6 },
  status: { background: "#F3E2D2", color: "#6A3F25", borderRadius: 20, padding: "6px 10px", fontSize: 11, fontWeight: 700, whiteSpace: "nowrap" },
  time: { color: "#76685D", fontSize: 12, margin: "14px 0", borderBottom: "1px solid #EFE8E2", paddingBottom: 12 },
  items: { display: "grid", gap: 9, minHeight: 70 },
  item: { display: "flex", justifyContent: "space-between", gap: 12, fontSize: 14 },
  cardFooter: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginTop: 18, paddingTop: 14, borderTop: "1px solid #EFE8E2", flexWrap: "wrap" },
  primaryButton: { background: "#9A6A45", color: "#FFFFFF", border: 0, borderRadius: 9, padding: "10px 13px", fontWeight: 700, cursor: "pointer" },
  secondaryButton: { background: "transparent", color: "#FBFAF8", border: "1px solid #80604D", borderRadius: 9, padding: "9px 12px", textDecoration: "none", cursor: "pointer", fontWeight: 600 },
  refreshButton: { background: "#FFFFFF", color: "#6A3F25", border: "1px solid #CDB8A5", borderRadius: 9, padding: "9px 14px", cursor: "pointer", fontWeight: 700 },
  error: { background: "#FDECEC", color: "#9B3027", border: "1px solid #E7AAA4", borderRadius: 10, padding: 13, marginBottom: 18 },
  notice: { background: "#ECFDF5", color: "#047857", border: "1px solid #A7F3D0", borderRadius: 10, padding: 13, marginBottom: 18 },
  empty: { background: "#FFFFFF", border: "1px dashed #CDB8A5", borderRadius: 16, padding: "56px 20px", textAlign: "center" },
  emptyIcon: { color: "#477A58", fontSize: 30, marginBottom: 8 },
  customer: { display: "flex", flexWrap: "wrap", gap: 12, marginTop: 12, color: "#76685D", fontSize: 12 },
  payment: { color: "#76685D", fontSize: 12 },
};
