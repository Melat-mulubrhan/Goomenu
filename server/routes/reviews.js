import { Router } from "express";
import crypto from "crypto";
import { db } from "../db.js";
import { rateLimit, requireRestaurantAccess, requireRoles } from "../security.js";
import { authorizeRestaurantRole } from "../staffAuth.js";

const router = Router();

router.get("/api/reviews", async (req, res) => {
  try {
    const restaurantId = req.query.restaurantId;
    if (typeof restaurantId !== "string" || !restaurantId.trim()) {
      return res.status(400).json({ success: false, message: "Restaurant ID is required." });
    }
    const { data, error } = await db.from("reviews").select("*").order("timestamp", { ascending: false });
    if (error) throw error;
    const reviews = (data || []).filter((review) =>
      String(review.restaurantId ?? review.restaurant_id) === restaurantId
    );
    return res.json(reviews);
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.post("/api/reviews", rateLimit(), async (req, res) => {
  try {
    const restaurantId = req.body?.restaurantId;
    const rating = Number(req.body?.rating);
    if (!restaurantId || !Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ success: false, message: "Restaurant and a 1–5 star rating are required." });
    }
    const { data: restaurant, error: restaurantError } = await db.from("restaurants")
      .select("id, service_mode").eq("id", String(restaurantId)).maybeSingle();
    if (restaurantError) throw restaurantError;
    if (!restaurant) return res.status(404).json({ success: false, message: "Restaurant not found." });
    const review = {
      restaurantId: String(restaurantId),
      rating,
      message: String(req.body?.message || "").slice(0, 1000),
      comment: String(req.body?.comment || req.body?.message || "").slice(0, 1000),
      serviceMode: req.body?.serviceMode || restaurant.service_mode || "waiter",
      orderId: req.body?.orderId || null,
      id: req.body?.id || crypto.randomUUID(),
      timestamp: new Date().toISOString(),
    };
    const { error } = await db.from("reviews").insert(review);
    if (error) throw error;
    return res.json({ success: true, review });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.delete("/api/reviews/:restaurantId", requireRestaurantAccess, async (req, res) => {
  const restaurantId = String(req.params.restaurantId);
  try {
    const { error: camelCaseError } = await db.from("reviews")
      .delete()
      .eq("restaurantId", restaurantId);
    if (camelCaseError) throw camelCaseError;

    const { error: snakeCaseError } = await db.from("reviews")
      .delete()
      .eq("restaurant_id", restaurantId);
    if (snakeCaseError) throw snakeCaseError;

    return res.json({ success: true });
  } catch (err) {
    console.error("review clear:", err);
    return res.status(500).json({ success: false, message: "Reviews could not be deleted." });
  }
});

router.delete("/api/reviews/:restaurantId/:reviewId", requireRestaurantAccess, async (req, res) => {
  try {
    const { data: reviews, error: loadError } = await db.from("reviews").select("*");
    if (loadError) throw loadError;
    const review = (reviews || []).find(
      (item) =>
        String(item.id || item._id) === String(req.params.reviewId) &&
        String(item.restaurantId || item.restaurant_id) === String(req.params.restaurantId)
    );
    if (!review) return res.status(404).json({ success: false, message: "Review not found." });

    const storageIdField = review.id != null ? "id" : "_id";
    let deletion = db.from("reviews").delete().eq(storageIdField, review.id ?? review._id);
    deletion = review.restaurantId != null
      ? deletion.eq("restaurantId", req.params.restaurantId)
      : deletion.eq("restaurant_id", req.params.restaurantId);
    const { error } = await deletion;
    if (error) throw error;
    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.get("/api/reset-requests", requireRoles("admin"), async (req, res) => {
  try {
    const { data, error } = await db.from("reset_requests").select("*").order("requested_at", { ascending: false });
    if (error) return res.status(500).json({ success: false, message: error.message, code: error.code });
    return res.json({ success: true, requests: data || [] });
  } catch (err) {
    return res.status(500).json({ success: false, message: "Server error.", debug: err.message });
  }
});

router.put("/api/reset-requests/:id", requireRoles("admin"), async (req, res) => {
  const { error } = await db
    .from("reset_requests")
    .update({ status: req.body?.status || "resolved" })
    .eq("id", req.params.id);
  if (error) return res.status(500).json({ success: false, message: error.message });
  return res.json({ success: true });
});

router.delete("/api/reset-requests/:id", requireRoles("admin"), async (req, res) => {
  const { error } = await db.from("reset_requests").delete().eq("id", req.params.id);
  if (error) return res.status(500).json({ success: false, message: error.message });
  return res.json({ success: true });
});

router.post("/api/waiter-calls/:restaurantId", rateLimit(), async (req, res) => {
  try {
    const { data: restaurant, error: restaurantError } = await db.from("restaurants")
      .select("service_mode").eq("id", req.params.restaurantId).maybeSingle();
    if (restaurantError) throw restaurantError;
    if (!restaurant) return res.status(404).json({ success: false, message: "Restaurant not found." });
    if ((restaurant.service_mode || "waiter") !== "waiter") {
      return res.status(409).json({ success: false, message: "This restaurant uses self-service ordering." });
    }
    const row = {
      id: crypto.randomUUID(),
      restaurant_id: String(req.params.restaurantId),
      table_number: req.body?.table ?? null,
      message: String(req.body?.message || "").slice(0, 500),
      status: "pending",
      created_at: new Date().toISOString(),
    };
    const { error } = await db.from("waiter_calls").insert(row);
    if (error) {
      console.error("waiter call:", error);
      return res.status(500).json({ success: false, message: "Server error." });
    }
    return res.json({ success: true, call: { id: row.id, status: row.status } });
  } catch (err) {
    console.error("waiter call:", err);
    return res.status(500).json({ success: false, message: "Server error." });
  }
});

router.put("/api/waiter-calls/:restaurantId/:callId", requireRestaurantAccess, async (req, res) => {
  const { callId } = req.params;
  const status = req.body?.status;
  const restaurantId = req.auth.role === "admin" ? req.params.restaurantId : String(req.auth.sub);
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/.test(callId)) {
    return res.status(400).json({ success: false, message: "Invalid waiter call ID." });
  }
  if (status !== "assigned" && status !== "resolved") {
    return res.status(400).json({ success: false, message: "Invalid waiter call status." });
  }

  try {
    const { data: call, error: lookupError } = await db.from("waiter_calls")
      .select("id")
      .eq("id", callId)
      .eq("restaurant_id", restaurantId)
      .maybeSingle();
    if (lookupError) {
      console.error("waiter call lookup:", lookupError);
      return res.status(500).json({ success: false, message: "Server error." });
    }
    if (!call) return res.status(404).json({ success: false, message: "Waiter call not found." });

    const { error } = await db.from("waiter_calls")
      .update({ status })
      .eq("id", callId)
      .eq("restaurant_id", restaurantId);
    if (error) {
      console.error("waiter call update:", error);
      return res.status(500).json({ success: false, message: "Server error." });
    }
    return res.json({ success: true });
  } catch (error) {
    console.error("waiter call update:", error);
    return res.status(500).json({ success: false, message: "Server error." });
  }
});

function tableNumberOf(table) {
  const raw = table.table_number ?? table.tableNumber;
  if (raw !== undefined && raw !== null && raw !== "") {
    const explicit = Number(raw);
    return Number.isSafeInteger(explicit) && explicit > 0 ? explicit : null;
  }
  const match = String(table.name || "").trim().match(/^Table\s+(\d+)$/i);
  return match ? Number(match[1]) : null;
}

function normalizeTable(table) {
  const id = table.id ?? (table._id ? String(table._id) : undefined);
  const table_number = tableNumberOf(table);
  return {
    ...table,
    ...(id ? { id: String(id) } : {}),
    ...(table_number ? { table_number } : {}),
  };
}

function validTableNumber(value) {
  return Number.isSafeInteger(value) && value > 0 && value <= 99999;
}

async function loadRestaurantTables(restaurantId) {
  const { data, error } = await db.from("tables").select("*");
  if (error) throw error;
  return (data || [])
    .filter((table) => String(table.restaurant_id || table.restaurantId) === String(restaurantId))
    .map(normalizeTable);
}

router.get("/api/tables/:restaurantId", requireRestaurantAccess, async (req, res) => {
  try {
    return res.json(await loadRestaurantTables(req.params.restaurantId));
  } catch (error) {
    console.error("tables list:", error);
    return res.status(500).json({ success: false, message: "Tables could not be loaded." });
  }
});

router.post("/api/tables/:restaurantId", requireRestaurantAccess, async (req, res) => {
  try {
    const body = req.body?.item || req.body;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return res.status(400).json({ success: false, message: "Invalid table." });
    }

    const name = String(body.name || "").trim();
    const table_number = tableNumberOf(body);
    const capacity = Number(body.capacity);
    if (!name || name.length > 80) {
      return res.status(400).json({ success: false, message: "Enter a table name up to 80 characters." });
    }
    if (!validTableNumber(table_number)) {
      return res.status(400).json({ success: false, message: "Table number must be a positive whole number." });
    }
    if (!Number.isSafeInteger(capacity) || capacity < 1 || capacity > 999) {
      return res.status(400).json({ success: false, message: "Table capacity must be a positive whole number." });
    }

    const restaurantId = String(req.params.restaurantId);
    const id = String(body.id || crypto.randomUUID()).trim();
    if (!id || id.length > 128) {
      return res.status(400).json({ success: false, message: "Invalid table ID." });
    }
    const tables = await loadRestaurantTables(restaurantId);
    if (tables.some((table) => table.id === id)) {
      return res.status(409).json({
        success: false,
        reason: "duplicate_table_id",
        message: "This table ID already exists for this restaurant.",
      });
    }
    if (tables.some((table) => table.table_number === table_number)) {
      return res.status(409).json({
        success: false,
        reason: "duplicate_table_number",
        message: `Table number ${table_number} is already in use for this restaurant.`,
      });
    }

    const now = new Date().toISOString();
    const row = {
      id,
      restaurant_id: restaurantId,
      table_number,
      name,
      capacity,
      status: String(body.status || "Available"),
      created_at: now,
      updated_at: now,
    };
    const { error } = await db.from("tables").insert(row);
    if (error) {
      console.error("table create:", error);
      return res.status(500).json({ success: false, message: "Table could not be saved." });
    }
    return res.status(201).json({ success: true, item: row });
  } catch (error) {
    console.error("table create:", error);
    return res.status(500).json({ success: false, message: "Table could not be saved." });
  }
});

router.put("/api/tables/:restaurantId/:itemId", requireRestaurantAccess, async (req, res) => {
  try {
    const { restaurantId: rawRestaurantId, itemId } = req.params;
    const restaurantId = String(rawRestaurantId);
    const tables = await loadRestaurantTables(restaurantId);
    const existing = tables.find((table) => table.id === String(itemId));
    if (!existing) return res.status(404).json({ success: false, message: "Table not found." });

    const body = req.body?.item || req.body;
    const name = String(body?.name ?? existing.name).trim();
    const table_number = tableNumberOf({
      ...existing,
      ...body,
      table_number: body?.table_number ?? body?.tableNumber ?? existing.table_number,
    });
    const capacity = Number(body?.capacity ?? existing.capacity);
    if (!name || name.length > 80) {
      return res.status(400).json({ success: false, message: "Enter a table name up to 80 characters." });
    }
    if (!validTableNumber(table_number)) {
      return res.status(400).json({ success: false, message: "Table number must be a positive whole number." });
    }
    if (!Number.isSafeInteger(capacity) || capacity < 1 || capacity > 999) {
      return res.status(400).json({ success: false, message: "Table capacity must be a positive whole number." });
    }
    if (tables.some((table) => table.id !== existing.id && table.table_number === table_number)) {
      return res.status(409).json({ success: false, message: "This table number is already in use." });
    }

    const row = {
      name,
      table_number,
      capacity,
      status: String(body?.status ?? existing.status ?? "Available"),
      updated_at: new Date().toISOString(),
    };
    const { error } = await db.from("tables")
      .update(row)
      .eq("id", itemId)
      .eq("restaurant_id", restaurantId);
    if (error) {
      console.error("table update:", error);
      return res.status(500).json({ success: false, message: "Table could not be updated." });
    }
    return res.json({ success: true, item: { ...existing, ...row } });
  } catch (error) {
    console.error("table update:", error);
    return res.status(500).json({ success: false, message: "Table could not be updated." });
  }
});

router.delete("/api/tables/:restaurantId/:itemId", requireRestaurantAccess, async (req, res) => {
  try {
    const { restaurantId: rawRestaurantId, itemId } = req.params;
    const restaurantId = String(rawRestaurantId);
    const existing = (await loadRestaurantTables(restaurantId))
      .find((table) => table.id === String(itemId));
    if (!existing) return res.status(404).json({ success: false, message: "Table not found." });

    const { error } = await db.from("tables")
      .delete()
      .eq("id", itemId)
      .eq("restaurant_id", restaurantId);
    if (error) {
      console.error("table delete:", error);
      return res.status(500).json({ success: false, message: "Table could not be deleted." });
    }
    return res.json({ success: true });
  } catch (error) {
    console.error("table delete:", error);
    return res.status(500).json({ success: false, message: "Table could not be deleted." });
  }
});

for (const collection of ["staff", "kitchen", "inventory", "campaigns"]) {
  router.get(`/api/${collection}/:restaurantId`, requireRestaurantAccess, async (req, res) => {
    const table = collection === "waiter-calls" ? "waiter_calls" : collection;
    const { data, error } = await db.from(table).select("*");
    if (error) return res.status(500).json({ success: false, message: error.message });
    const rows = (data || []).filter(
      (row) => String(row.restaurant_id || row.restaurantId) === String(req.params.restaurantId)
    );
    return res.json(rows);
  });

  router.post(`/api/${collection}/:restaurantId`, requireRestaurantAccess, async (req, res) => {
    const body = req.body?.item || req.body;
    if (!body || typeof body !== "object") return res.status(400).json({ success: false, message: "Invalid item." });
    const row = {
      ...body,
      id: body.id || crypto.randomUUID(),
      restaurant_id: String(req.params.restaurantId),
      created_at: body.created_at || new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    const { error } = await db.from(collection).upsert(row, { onConflict: "restaurant_id,id" });
    if (error) return res.status(500).json({ success: false, message: error.message });
    return res.json({ success: true, item: row });
  });

  router.delete(`/api/${collection}/:restaurantId/:itemId`, requireRestaurantAccess, async (req, res) => {
    const { error } = await db.from(collection).delete().eq("id", req.params.itemId).eq("restaurant_id", req.params.restaurantId);
    if (error) return res.status(500).json({ success: false, message: error.message });
    return res.json({ success: true });
  });
}

router.get("/api/waiter-calls/:restaurantId", async (req, res) => {
  try {
    const restaurantId = String(req.params.restaurantId);
    const access = await authorizeRestaurantRole(req, res, restaurantId, ["waiter", "kitchen", "manager"]);
    if (!access) return;
    const { data, error } = await db.from("waiter_calls").select("id, restaurant_id, table_number, message, status, created_at");
    if (error) return res.status(500).json({ success: false, message: "Server error." });
    const rows = (data || []).filter(
      (row) => String(row.restaurant_id || row.restaurantId) === restaurantId
    );
    return res.json(rows);
  } catch (error) {
    console.error("waiter calls list:", error);
    return res.status(500).json({ success: false, message: "Server error." });
  }
});

export default router;
