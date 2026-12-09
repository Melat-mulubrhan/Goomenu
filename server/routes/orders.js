import { Router } from "express";
import crypto from "crypto";
import { db } from "../db.js";
import { rateLimit, readAuth, requireRestaurantAccess } from "../security.js";
import {
  authorizeRestaurantRole,
  getAssignedTables,
  tableMatchesAssigned,
} from "../staffAuth.js";
import {
  createPendingPayment,
  normalizePaymentMethod,
  paymentSummary,
} from "../paymentService.js";

const router = Router();
const OWNER_ORDER_STATUSES = ["pending", "accepted", "preparing", "ready", "completed", "cancelled"];
const SELF_SERVICE_STATUSES = ["pending", "accepted", "preparing", "ready_for_collection", "collected", "cancelled"];
const STAFF_ORDER_TRANSITIONS = {
  pending: ["accepted", "cancelled"],
  accepted: ["preparing", "cancelled"],
  preparing: ["ready"],
  ready: ["completed"],
};
const SELF_SERVICE_TRANSITIONS = {
  pending: ["accepted", "cancelled"],
  accepted: ["preparing", "cancelled"],
  preparing: ["ready_for_collection"],
  ready_for_collection: ["collected"],
};

function normalizeOrderStatus(status, mode) {
  const normalized = String(status || "pending").trim().toLowerCase().replace(/\s+/g, "_");
  if (normalized === "cooking") return "preparing";
  if (normalized === "assigned") return "accepted";
  if (mode === "self_service" && normalized === "ready") return "ready_for_collection";
  return normalized;
}

function flatten(row, payment = null, { includeCommission = false, includeAudit = false, includeReference = true } = {}) {
  return {
    id: row.id,
    restaurantId: row.restaurant_id,
    created_at: row.created_at,
    updated_at: row.updated_at,
    ...(row.order_data || {}),
    status: row.order_data?.status || "pending",
    payment: paymentSummary(payment, { includeCommission, includeAudit, includeReference }),
    paymentStatus: payment?.status || "pending",
  };
}

async function insertOrder(restaurantId, order, idempotency) {
  const id = order.id || crypto.randomUUID();
  const now = new Date().toISOString();
  const { error } = await db.from("orders_new").insert({
    ...(idempotency ? { _id: idempotency.storageId, idempotency: idempotency.metadata } : {}),
    id,
    restaurant_id: String(restaurantId),
    order_data: { ...order, id, status: order.status || "pending" },
    created_at: now,
    updated_at: now,
  });
  return { id, error };
}

async function ensurePaymentRecord(restaurantId, orderId, order) {
  const { data: existing, error: loadError } = await db.from("payment_records")
    .select("*")
    .eq("restaurant_id", String(restaurantId))
    .eq("order_id", String(orderId))
    .maybeSingle();
  if (loadError) throw loadError;
  if (existing) return existing;

  const payment = createPendingPayment({
    restaurantId,
    orderId,
    method: order.paymentMethod,
    amount: order.total,
  });
  const { error } = await db.from("payment_records").insert(payment);
  if (error) {
    if (error.code === 11000) {
      const { data: racedPayment, error: raceError } = await db.from("payment_records")
        .select("*")
        .eq("restaurant_id", String(restaurantId))
        .eq("order_id", String(orderId))
        .maybeSingle();
      if (raceError) throw raceError;
      if (racedPayment) return racedPayment;
    }
    throw error;
  }
  return payment;
}

function hash(value) {
  return crypto.createHash("sha256").update(String(value)).digest("hex");
}

function orderRequestHash(order) {
  const items = Array.isArray(order.items)
    ? order.items.map((item) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        return { invalid: typeof item };
      }
      return {
        id: item.id == null ? null : String(item.id),
        name: typeof item.name === "string" ? item.name.trim() : null,
        quantity: item.qty ?? item.quantity ?? 1,
      };
    })
    : null;
  return hash(JSON.stringify({
    table: order.table ?? null,
    customerName: typeof order.customerName === "string" ? order.customerName.slice(0, 120) : null,
    customerPhone: typeof order.customerPhone === "string" ? order.customerPhone.slice(0, 40) : null,
    notes: typeof order.notes === "string" ? order.notes.slice(0, 1000) : null,
    paymentMethod: typeof order.paymentMethod === "string"
      ? order.paymentMethod.trim().toLowerCase().replace(/[\s-]+/g, "_")
      : "cash",
    items,
  }));
}

async function findIdempotentOrder(storageId, restaurantId, metadata) {
  const { data, error } = await db.from("orders_new")
    .select("id, restaurant_id, order_data, idempotency")
    .eq("_id", storageId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  if (String(data.restaurant_id) !== String(restaurantId) ||
      data.idempotency?.restaurantId !== String(restaurantId) ||
      data.idempotency?.contextHash !== metadata.contextHash ||
      data.idempotency?.requestHash !== metadata.requestHash) {
    return { conflict: true };
  }
  return { id: data.id, order: data.order_data };
}

async function normalizeOrderFromMenu(restaurantId, order) {
  const { data: menu, error } = await db.from("menus").select("foods").eq("restaurant_id", String(restaurantId)).maybeSingle();
  if (error) throw error;
  const foods = Array.isArray(menu?.foods) ? menu.foods : [];
  if (!Array.isArray(order.items) || order.items.length === 0) {
    throw Object.assign(new Error("At least one menu item is required."), { status: 400 });
  }

  if (!menu || foods.length === 0) {
    throw Object.assign(new Error("This restaurant menu is unavailable."), { status: 400 });
  }

  const items = order.items.map((requested) => {
    if (!requested || typeof requested !== "object" || Array.isArray(requested)) {
      throw Object.assign(new Error("One or more order items are invalid."), { status: 400 });
    }

    const requestedId = requested.id == null ? null : String(requested.id);
    const requestedName = typeof requested.name === "string" ? requested.name.trim() : "";
    const matches = foods.filter((candidate) => {
      if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) return false;
      if (requestedId !== null) {
        const candidateId = candidate.id ?? candidate._id;
        return candidateId != null
          ? String(candidateId) === requestedId
          : String(candidate.name || "").toLowerCase() === requestedId.toLowerCase();
      }
      return requestedName !== "" &&
        String(candidate.name || "").toLowerCase() === requestedName.toLowerCase();
    });
    if (matches.length !== 1) {
      throw Object.assign(new Error("One or more order items are invalid or unavailable."), { status: 400 });
    }

    const food = matches[0];
    if (typeof food.name !== "string" || !food.name.trim()) {
      throw Object.assign(new Error("One or more menu items are invalid."), { status: 400 });
    }
    const availability = food.available ?? food.isAvailable ?? food.is_available;
    const status = String(food.status || "").trim().toLowerCase();
    if (availability === false || availability === 0 || ["false", "0"].includes(String(availability).trim().toLowerCase()) ||
        ["unavailable", "sold out", "sold_out", "sold-out", "out of stock", "out_of_stock", "inactive"].includes(status)) {
      throw Object.assign(new Error("One or more order items are invalid or unavailable."), { status: 400 });
    }

    const rawQuantity = requested.qty ?? requested.quantity;
    const quantity = rawQuantity === undefined ? 1 : Number(rawQuantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
      throw Object.assign(new Error("One or more order items are invalid."), { status: 400 });
    }
    const price = Number(food.price);
    if (!Number.isFinite(price) || price < 0) {
      throw Object.assign(new Error("One or more menu prices are invalid."), { status: 400 });
    }

    return {
      id: String(food.id ?? food._id ?? food.name),
      name: String(food.name),
      description: typeof food.description === "string" ? food.description : "",
      category: typeof food.category === "string" ? food.category : "Menu",
      image: typeof food.image === "string" ? food.image : (typeof food.photo === "string" ? food.photo : ""),
      unitPrice: price,
      price,
      quantity,
      qty: quantity,
      lineTotal: price * quantity,
    };
  });

  let table = null;
  if (order.table !== undefined && order.table !== null && String(order.table).trim() !== "") {
    if (!["string", "number"].includes(typeof order.table)) {
      throw Object.assign(new Error("Invalid table."), { status: 400 });
    }
    const requestedTable = String(order.table).trim();
    if (requestedTable.length > 128) {
      throw Object.assign(new Error("Invalid table."), { status: 400 });
    }
    const { data: tables, error: tableError } = await db.from("tables")
      .select("id, restaurant_id, restaurantId, table_number, tableNumber, name");
    if (tableError) throw tableError;
    const matchingTables = (tables || []).filter((candidate) => {
      if (String(candidate.restaurant_id ?? candidate.restaurantId) !== String(restaurantId)) return false;
      return [candidate.id, candidate._id, candidate.table_number, candidate.tableNumber, candidate.name]
        .some((value) => value != null && String(value) === requestedTable);
    });
    if (matchingTables.length !== 1) {
      throw Object.assign(new Error("Table not found for this restaurant."), { status: 400 });
    }
    const selectedTable = matchingTables[0];
    table = String(selectedTable.table_number ?? selectedTable.tableNumber ?? selectedTable.name ?? selectedTable.id);
  }

  const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
  return {
    ...(typeof order.customerName === "string" ? { customerName: order.customerName.slice(0, 120) } : {}),
    ...(typeof order.customerPhone === "string" ? { customerPhone: order.customerPhone.slice(0, 40) } : {}),
    ...(typeof order.notes === "string" ? { notes: order.notes.slice(0, 1000) } : {}),
    table,
    items,
    subtotal,
    total: subtotal,
    paymentMethod: normalizePaymentMethod(order.paymentMethod || "cash"),
  };
}

async function restaurantServiceMode(restaurantId) {
  const { data, error } = await db.from("restaurants").select("service_mode").eq("id", restaurantId).maybeSingle();
  if (error) throw error;
  return data?.service_mode || "waiter";
}

function isValidStatusTransition(mode, currentStatus, nextStatus) {
  return mode === "self_service"
    ? SELF_SERVICE_TRANSITIONS[currentStatus]?.includes(nextStatus) || false
    : STAFF_ORDER_TRANSITIONS[currentStatus]?.includes(nextStatus) || false;
}

function canStaffTransition(mode, role, currentStatus, nextStatus) {
  if (mode === "self_service") {
    if (role === "kitchen") {
      return (currentStatus === "accepted" && nextStatus === "preparing") ||
        (currentStatus === "preparing" && nextStatus === "ready_for_collection");
    }
    if (role === "waiter") {
      return (currentStatus === "pending" && ["accepted", "cancelled"].includes(nextStatus)) ||
        (currentStatus === "accepted" && nextStatus === "cancelled") ||
        (currentStatus === "ready_for_collection" && nextStatus === "collected");
    }
    return isValidStatusTransition(mode, currentStatus, nextStatus);
  }
  if (role === "kitchen") {
    return (currentStatus === "accepted" && nextStatus === "preparing") ||
      (currentStatus === "preparing" && nextStatus === "ready");
  }
  if (role === "waiter") {
    return (currentStatus === "pending" && ["accepted", "cancelled"].includes(nextStatus)) ||
      (currentStatus === "accepted" && nextStatus === "cancelled") ||
      (currentStatus === "ready" && nextStatus === "completed");
  }
  return STAFF_ORDER_TRANSITIONS[currentStatus]?.includes(nextStatus) || false;
}

function isSupportedOrderStatus(mode, status) {
  return (mode === "self_service" ? SELF_SERVICE_STATUSES : OWNER_ORDER_STATUSES).includes(status);
}

function constrainOrderVersion(query, row) {
  query = row.updated_at == null
    ? query.is("updated_at", null)
    : query.eq("updated_at", row.updated_at);
  if (row.order_data?.status !== undefined) {
    query = query.eq("order_data.status", row.order_data.status);
  }
  return query;
}

async function loadOwnedOrder(req, res) {
  const auth = readAuth(req);
  if (!auth) {
    res.status(401).json({ success: false, message: "Authentication required." });
    return null;
  }

  let lookup = db
    .from("orders_new")
    .select("id, restaurant_id, order_data, updated_at")
    .eq("id", req.params.orderId);
  if (req.params.restaurantId) {
    lookup = lookup.eq("restaurant_id", req.params.restaurantId);
  } else if (auth.role === "owner") {
    lookup = lookup.eq("restaurant_id", auth.sub);
  }
  const { data, error } = await lookup.maybeSingle();
  if (error) {
    console.error("order lookup:", error);
    res.status(500).json({ success: false, message: "Server error." });
    return null;
  }
  if (!data) {
    res.status(404).json({ success: false, message: "Order not found." });
    return null;
  }
  if (req.params.restaurantId && String(data.restaurant_id) !== String(req.params.restaurantId)) {
    res.status(404).json({ success: false, message: "Order not found." });
    return null;
  }
  const allowed = auth.role === "admin" || (auth.role === "owner" && String(auth.sub) === String(data.restaurant_id));
  if (!allowed) {
    res.status(403).json({ success: false, message: "You cannot change this order." });
    return null;
  }
  return data;
}

router.post("/api/order", rateLimit(), async (req, res) => {
  try {
    const { restaurantId, order } = req.body || {};
    if (!restaurantId || typeof order !== "object" || order === null || Array.isArray(order)) {
      return res.status(400).json({ success: false, message: "Missing fields." });
    }
    const cleanRestaurantId = String(restaurantId).trim();
    if (!cleanRestaurantId || cleanRestaurantId.length > 128) {
      return res.status(400).json({ success: false, message: "Invalid restaurant." });
    }
    const { data: restaurant, error: restaurantError } = await db.from("restaurants")
      .select("id, service_mode")
      .eq("id", cleanRestaurantId)
      .maybeSingle();
    if (restaurantError) throw restaurantError;
    if (!restaurant) return res.status(404).json({ success: false, message: "Restaurant not found." });

    const idempotencyKey = req.get("Idempotency-Key");
    const customerSession = req.get("X-Customer-Session");
    let idempotency = null;
    if (idempotencyKey !== undefined || customerSession !== undefined) {
      if (typeof idempotencyKey !== "string" || !/^[A-Za-z0-9._~-]{16,128}$/.test(idempotencyKey) ||
          typeof customerSession !== "string" || !/^[A-Za-z0-9._~-]{16,128}$/.test(customerSession)) {
        return res.status(400).json({
          success: false,
          message: "A valid idempotency key and customer session are required together.",
        });
      }
      const metadata = {
        contextHash: hash(customerSession),
        requestHash: orderRequestHash(order),
      };
      idempotency = {
        storageId: `IDEM-${hash(`${cleanRestaurantId}:${idempotencyKey}`)}`,
        metadata,
      };
      const prior = await findIdempotentOrder(
        idempotency.storageId,
        cleanRestaurantId,
        metadata
      );
      if (prior?.conflict) {
        return res.status(409).json({
          success: false,
          message: "This idempotency key is already associated with a different session or order.",
        });
      }
      if (prior) {
        const payment = await ensurePaymentRecord(cleanRestaurantId, prior.id, prior.order);
        const savedOrder = {
          ...prior.order,
          payment: paymentSummary(payment),
          paymentStatus: payment.status,
        };
        return res.json({ success: true, orderId: prior.id, order: savedOrder, replayed: true });
      }
    }

    const mode = restaurant.service_mode || "waiter";
    const pricedOrder = await normalizeOrderFromMenu(cleanRestaurantId, order);
    const normalizedOrder = {
      ...pricedOrder,
      id: crypto.randomUUID(),
      status: "pending",
      serviceMode: mode,
    };
    if (idempotency) {
      idempotency.metadata.restaurantId = cleanRestaurantId;
    }
    const { id, error } = await insertOrder(cleanRestaurantId, normalizedOrder, idempotency);
    if (error) {
      if (idempotency && error.code === 11000) {
        const prior = await findIdempotentOrder(
          idempotency.storageId,
          cleanRestaurantId,
          idempotency.metadata
        );
        if (prior && !prior.conflict) {
          const payment = await ensurePaymentRecord(cleanRestaurantId, prior.id, prior.order);
          const savedOrder = {
            ...prior.order,
            payment: paymentSummary(payment),
            paymentStatus: payment.status,
          };
          return res.json({ success: true, orderId: prior.id, order: savedOrder, replayed: true });
        }
        if (prior?.conflict) {
          return res.status(409).json({
            success: false,
            message: "This idempotency key is already associated with a different session or order.",
          });
        }
      }
      console.error("order create:", error);
      return res.status(500).json({ success: false, message: "Server error.", code: error.code });
    }
    const payment = await ensurePaymentRecord(cleanRestaurantId, id, normalizedOrder);
    const savedOrder = {
      ...normalizedOrder,
      payment: paymentSummary(payment),
      paymentStatus: payment.status,
    };
    return res.json({ success: true, orderId: id, order: savedOrder });
  } catch (err) {
    if (err.status === 400) {
      return res.status(400).json({ success: false, message: err.message });
    }
    console.error("order create:", err);
    return res.status(500).json({ success: false, message: "Server error.", debug: err.message });
  }
});

router.get("/api/order/:restaurantId/:orderId", async (req, res) => {
  try {
    const { data, error } = await db.from("orders_new").select("id, restaurant_id, order_data, created_at, updated_at")
      .eq("id", req.params.orderId).maybeSingle();
    if (error) throw error;
    if (!data || String(data.restaurant_id) !== String(req.params.restaurantId)) {
      return res.status(404).json({ success: false, message: "Order not found." });
    }
    const { data: payment, error: paymentError } = await db.from("payment_records")
      .select("*")
      .eq("restaurant_id", String(req.params.restaurantId))
      .eq("order_id", String(req.params.orderId))
      .maybeSingle();
    if (paymentError) throw paymentError;
    const mode = await restaurantServiceMode(req.params.restaurantId);
    const order = flatten(data, payment, { includeReference: false });
    return res.json({
      success: true,
      order: {
        id: order.id,
        status: normalizeOrderStatus(order.status, mode),
        payment: order.payment,
        paymentStatus: order.paymentStatus,
        table: order.table || null,
        total: order.total || 0,
        items: order.items || [],
        created_at: order.created_at,
        updated_at: order.updated_at,
      },
    });
  } catch (err) {
    console.error("public order read:", err);
    return res.status(500).json({ success: false, message: "Server error." });
  }
});

router.post("/api/orders/:restaurantId", requireRestaurantAccess, async (req, res) => {
  try {
    const order = req.body?.order || req.body;
    if (!order || typeof order !== "object") return res.status(400).json({ success: false, message: "Missing fields." });
    const { id, error } = await insertOrder(req.params.restaurantId, order);
    if (error) {
      console.error("order create:", error);
      return res.status(500).json({ success: false, message: "Server error." });
    }
    return res.json({ success: true, orderId: id });
  } catch (err) {
    console.error("order create:", err);
    return res.status(500).json({ success: false, message: "Server error.", debug: err.message });
  }
});

router.get("/api/orders/:restaurantId", async (req, res) => {
  try {
    const restaurantId = String(req.params.restaurantId);
    const access = await authorizeRestaurantRole(req, res, restaurantId, ["waiter", "kitchen", "manager"]);
    if (!access) return;
    const { data, error } = await db
      .from("orders_new")
      .select("id, restaurant_id, order_data, created_at, updated_at")
      .eq("restaurant_id", restaurantId)
      .order("created_at", { ascending: false });
    if (error) {
      console.error("orders list:", error);
      return res.status(500).json({ success: false, message: "Server error.", code: error.code });
    }
    const rows = data || [];
    const mode = await restaurantServiceMode(restaurantId);
    const { data: payments, error: paymentError } = await db.from("payment_records")
      .select("*")
      .eq("restaurant_id", restaurantId);
    if (paymentError) throw paymentError;
    const paymentByOrder = new Map((payments || []).map((payment) => [String(payment.order_id), payment]));
    const waiterTables = access.staffRole === "waiter"
      ? await getAssignedTables(restaurantId, access.staff)
      : [];
    const includeCommission = access.auth.role === "owner";
    const includeAudit = access.auth.role === "owner";
    const includeReference = access.auth.role === "owner" || access.staffRole === "manager";
    const includeActor = access.auth.role === "owner" || access.staffRole === "manager";
    return res.json(rows.map((row) => {
      const order = flatten(
        row,
        paymentByOrder.get(String(row.id)),
        { includeCommission, includeAudit, includeReference, includeActor }
      );
      order.status = normalizeOrderStatus(order.status, mode);
      if (access.staffRole !== "waiter") return order;
      const assignedWaiter = row.order_data?.assigned_waiter_id ?? row.order_data?.assignedWaiterId;
      const assignedToCurrentWaiter = assignedWaiter == null ||
        String(assignedWaiter) === String(access.auth.sub);
      return {
        ...order,
        waiterAccess: {
          canManage: assignedToCurrentWaiter && tableMatchesAssigned(row.order_data?.table, waiterTables),
        },
      };
    }));
  } catch (err) {
    console.error("orders list:", err);
    return res.status(500).json({ success: false, message: "Server error.", debug: err.message });
  }
});

router.patch("/api/order/:orderId", async (req, res) => {
  try {
    const row = await loadOwnedOrder(req, res);
    if (!row) return;
    const requestedStatus = req.body?.status;
    if (typeof requestedStatus !== "string" || !requestedStatus.trim()) {
      return res.status(400).json({ success: false, message: "Status required." });
    }
    const mode = await restaurantServiceMode(row.restaurant_id);
    const status = normalizeOrderStatus(requestedStatus, mode);
    if (!isSupportedOrderStatus(mode, status)) {
      return res.status(400).json({
        success: false,
        message: mode === "self_service" ? "Invalid self-service order status." : "Invalid order status.",
      });
    }
    if (!isValidStatusTransition(mode, normalizeOrderStatus(row.order_data?.status, mode), status)) {
      return res.status(409).json({ success: false, message: "Invalid order status transition." });
    }
    let update = db
      .from("orders_new")
      .update({
        order_data: { ...(row.order_data || {}), status },
        updated_at: new Date().toISOString(),
      })
      .eq("id", row.id)
      .eq("restaurant_id", row.restaurant_id);
    update = constrainOrderVersion(update, row);
    const { error } = await update.select("id").single();
    if (error?.code === "PGRST116") {
      return res.status(409).json({ success: false, message: "Order status changed; refresh and try again." });
    }
    if (error) throw error;
    return res.json({ success: true });
  } catch (err) {
    console.error("order update:", err);
    return res.status(500).json({ success: false, message: "Server error.", debug: err.message });
  }
});

router.put("/api/orders/:restaurantId/:orderId", async (req, res) => {
  try {
    const restaurantId = String(req.params.restaurantId);
    const access = await authorizeRestaurantRole(req, res, restaurantId, ["waiter", "kitchen", "manager"]);
    if (!access) return;
    if (access.auth.role === "admin") {
      return res.status(403).json({ success: false, message: "Platform administrators cannot update restaurant order workflow statuses." });
    }
    const { data: row, error: lookupError } = await db.from("orders_new")
      .select("id, restaurant_id, order_data, updated_at")
      .eq("id", req.params.orderId)
      .eq("restaurant_id", restaurantId)
      .maybeSingle();
    if (lookupError) throw lookupError;
    if (!row || String(row.restaurant_id) !== restaurantId) {
      return res.status(404).json({ success: false, message: "Order not found." });
    }
    const requestedStatus = typeof req.body?.status === "string" ? req.body.status.trim() : "";
    if (!requestedStatus || requestedStatus.length > 40) {
      return res.status(400).json({ success: false, message: "A valid order status is required." });
    }
    const mode = await restaurantServiceMode(row.restaurant_id);
    let status = normalizeOrderStatus(requestedStatus, mode);
    if (!isSupportedOrderStatus(mode, status)) {
      return res.status(400).json({
        success: false,
        message: mode === "self_service" ? "Invalid self-service order status." : "Invalid order status.",
      });
    }
    const currentStatus = normalizeOrderStatus(row.order_data?.status, mode);
    const actorRole = access.staffRole || "manager";
    if (access.staffRole === "waiter") {
      const assignedWaiter = row.order_data?.assigned_waiter_id ?? row.order_data?.assignedWaiterId;
      const tables = await getAssignedTables(restaurantId, access.staff);
      if (!tableMatchesAssigned(row.order_data?.table, tables)) {
        return res.status(403).json({ success: false, message: "This order is not for one of your assigned tables." });
      }
      if (assignedWaiter != null && String(assignedWaiter) !== String(access.auth.sub)) {
        return res.status(403).json({ success: false, message: "This order is assigned to another waiter." });
      }
    }
    if (!canStaffTransition(mode, actorRole, currentStatus, status)) {
      return res.status(409).json({ success: false, message: "Invalid order status transition for this staff role." });
    }
    const orderData = {
      ...(row.order_data || {}),
      status,
      ...(access.staffRole === "waiter" && currentStatus === "pending" && status === "accepted"
        ? {
          assigned_waiter_id: String(access.auth.sub),
          assigned_waiter_name: access.staff.name,
        }
        : {}),
      ...(access.staffRole
        ? {
          audit: [
            ...(Array.isArray(row.order_data?.audit) ? row.order_data.audit : []),
            {
              action: "status-update",
              actor_id: String(access.auth.sub),
              actor_role: access.staffRole,
              from: currentStatus,
              to: status,
              at: new Date().toISOString(),
            },
          ],
        }
        : {}),
    };
    let update = db
      .from("orders_new")
      .update({
        order_data: orderData,
        updated_at: new Date().toISOString(),
      })
      .eq("id", row.id)
      .eq("restaurant_id", restaurantId);
    update = constrainOrderVersion(update, row);
    const { error } = await update.select("id").single();
    if (error?.code === "PGRST116") {
      return res.status(409).json({ success: false, message: "Order status changed; refresh and try again." });
    }
    if (error) throw error;
    return res.json({ success: true });
  } catch (err) {
    console.error("order update:", err);
    return res.status(500).json({ success: false, message: "Server error.", debug: err.message });
  }
});

router.delete("/api/orders/:restaurantId/:orderId", async (req, res) => {
  try {
    const row = await loadOwnedOrder(req, res);
    if (!row) return;
    const { error } = await db.from("orders_new")
      .delete()
      .eq("id", row.id)
      .eq("restaurant_id", row.restaurant_id);
    if (error) throw error;
    return res.json({ success: true });
  } catch (err) {
    console.error("order delete:", err);
    return res.status(500).json({ success: false, message: "Server error.", debug: err.message });
  }
});

export default router;
