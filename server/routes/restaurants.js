import { Router } from "express";
import bcrypt from "bcrypt";
import { db } from "../db.js";
import { passwordMatches, rateLimit, readAuth, requireRestaurantAccess, signToken } from "../security.js";

const router = Router();
const publicColumns = "id, name, owner, email, phone, address, is_premium, status, service_mode, created_at";
const SERVICE_MODES = new Set(["self_service", "waiter"]);
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\+?[\d\s().-]+$/;

function isOwnerOrAdminForRestaurant(auth, restaurantId) {
  return auth?.role === "admin" ||
    (auth?.role === "owner" && String(auth.sub) === String(restaurantId));
}

function withoutPassword(row) {
  if (!row) return row;
  const safe = { ...row };
  for (const key of Object.keys(safe)) {
    if (/password|pin|token|secret|credential|email_normalized|^_id$/i.test(key)) {
      delete safe[key];
    }
  }
  return safe;
}

router.get("/api/restaurants", async (req, res) => {
  try {
    const auth = readAuth(req);
    const columns = auth?.role === "admin"
      ? publicColumns
      : "id, name, address, is_premium, status, service_mode, created_at";
    let query = db.from("restaurants").select(columns);
    if (auth?.role === "owner") query = query.eq("id", String(auth.sub));
    const { data, error } = await query.order("created_at", { ascending: false });
    if (error) {
      console.error("restaurants list db error:", error);
      return res.status(500).json({
        success: false,
        message: "Server error.",
        debug: error.message,
        code: error.code,
        details: error.details,
        hint: error.hint,
      });
    }
    return res.json({ success: true, restaurants: data || [] });
  } catch (err) {
    console.error("restaurants list:", err);
    return res.status(500).json({ success: false, message: "Server error.", debug: err.message });
  }
});

router.get("/api/restaurants/:id", async (req, res) => {
  try {
    const auth = readAuth(req);
    const canSeeContact = auth?.role === "admin" || (auth?.role === "owner" && String(auth.sub) === String(req.params.id));
    const columns = canSeeContact ? publicColumns : "id, name, address, is_premium, status, service_mode";
    const { data, error } = await db.from("restaurants").select(columns).eq("id", req.params.id).maybeSingle();
    if (error) return res.status(500).json({ success: false, message: error.message });
    if (!data) return res.status(404).json({ success: false, message: "Restaurant not found." });
    return res.json(data);
  } catch (err) {
    console.error("restaurant read:", err);
    return res.status(500).json({ success: false, message: "Server error.", debug: err.message });
  }
});

router.post("/api/restaurants", rateLimit(), async (req, res) => {
  try {
    const { name, owner, email, phone, address, password, serviceMode } = req.body || {};
    const cleanName = typeof name === "string" ? name.trim() : "";
    const cleanOwner = typeof owner === "string" ? owner.trim() : "";
    const cleanEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
    const cleanPassword = typeof password === "string" ? password : "";
    if (!cleanName || !cleanOwner || !cleanEmail || !cleanPassword) {
      return res.status(400).json({ success: false, message: "Restaurant name, owner, email, and password are required." });
    }
    if (!EMAIL_PATTERN.test(cleanEmail)) {
      return res.status(400).json({ success: false, message: "A valid email is required." });
    }
    if (cleanPassword.length < 6) {
      return res.status(400).json({ success: false, message: "Password must be at least 6 characters." });
    }
    const service_mode = serviceMode || "waiter";
    if (!SERVICE_MODES.has(service_mode)) {
      return res.status(400).json({ success: false, message: "Invalid restaurant service mode." });
    }

    const { data: existingRestaurants, error: lookupError } = await db
      .from("restaurants")
      .select("id, email")
      .eq("email", cleanEmail)
      .collation({ locale: "en", strength: 2 });
    if (lookupError) {
      console.error("restaurant email lookup:", lookupError);
      return res.status(500).json({ success: false, message: "Server error." });
    }
    if (existingRestaurants?.length) {
      return res.status(409).json({ success: false, message: "A restaurant with this email already exists." });
    }

    const hash = await bcrypt.hash(cleanPassword, 10);
    const { data, error } = await db
      .from("restaurants")
      .insert({
        name: cleanName,
        owner: cleanOwner,
        email: cleanEmail,
        email_normalized: cleanEmail,
        phone: phone || null,
        address: address || null,
        password: hash,
        is_premium: false,
        service_mode,
        status: "active",
      })
      .select()
      .single();

    if (error) {
      if (error.code === 11000) {
        return res.status(409).json({ success: false, message: "A restaurant with this email already exists." });
      }
      console.error("restaurant create:", error);
      return res.status(500).json({ success: false, message: "Server error." });
    }
    return res.json({
      success: true,
      token: signToken({ role: "owner", sub: data.id }),
      restaurant: withoutPassword(data),
    });
  } catch (err) {
    console.error("restaurant create:", err);
    return res.status(500).json({ success: false, message: "Server error.", debug: err.message });
  }
});

async function updateRestaurant(req, res) {
  try {
    const { name, owner, email, phone, address, isPremium, serviceMode } = req.body || {};
    const patch = { updated_at: new Date().toISOString() };
    if (isPremium !== undefined) {
      if (typeof isPremium !== "boolean") {
        return res.status(400).json({ success: false, message: "Premium status must be a boolean." });
      }
      if (req.auth.role !== "admin") {
        return res.status(403).json({ success: false, message: "Only an administrator can change premium status." });
      }
      patch.is_premium = isPremium;
    }
    if (name !== undefined) {
      if (typeof name !== "string" || !name.trim() || name.trim().length > 120) {
        return res.status(400).json({ success: false, message: "Restaurant name must be between 1 and 120 characters." });
      }
      patch.name = name.trim();
    }
    if (owner !== undefined) patch.owner = owner;
    if (email !== undefined) {
      if (typeof email !== "string") {
        return res.status(400).json({ success: false, message: "A valid email is required." });
      }
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail || cleanEmail.length > 254 || !EMAIL_PATTERN.test(cleanEmail)) {
        return res.status(400).json({ success: false, message: "A valid email is required." });
      }
      const { data: matchingRestaurants, error: lookupError } = await db
        .from("restaurants")
        .select("id")
        .eq("email", cleanEmail)
        .collation({ locale: "en", strength: 2 });
      if (lookupError) throw lookupError;
      if (matchingRestaurants?.some((restaurant) => String(restaurant.id) !== String(req.params.id))) {
        return res.status(409).json({ success: false, message: "A restaurant with this email already exists." });
      }
      patch.email = cleanEmail;
      patch.email_normalized = cleanEmail;
    }
    if (phone !== undefined) {
      if (phone !== null && typeof phone !== "string") {
        return res.status(400).json({ success: false, message: "Phone number must be text." });
      }
      const cleanPhone = typeof phone === "string" ? phone.trim() : "";
      const digitCount = cleanPhone.replace(/\D/g, "").length;
      if (cleanPhone && (
        cleanPhone.length > 40 ||
        !PHONE_PATTERN.test(cleanPhone) ||
        digitCount < 7 ||
        digitCount > 15
      )) {
        return res.status(400).json({ success: false, message: "Enter a valid phone number." });
      }
      patch.phone = cleanPhone || null;
    }
    if (address !== undefined) patch.address = address;
    if (serviceMode !== undefined) {
      if (!SERVICE_MODES.has(serviceMode)) {
        return res.status(400).json({ success: false, message: "Invalid restaurant service mode." });
      }
      patch.service_mode = serviceMode;
    }
    if (Object.keys(patch).length === 1) {
      return res.status(400).json({ success: false, message: "At least one restaurant field is required." });
    }

    const { data, error } = await db.from("restaurants").update(patch).eq("id", req.params.id).select().single();
    if (error) {
      if (error.code === 11000) {
        return res.status(409).json({ success: false, message: "A restaurant with this email already exists." });
      }
      console.error("restaurant update:", error);
      return res.status(500).json({ success: false, message: "Server error." });
    }
    return res.json({ success: true, restaurant: withoutPassword(data) });
  } catch (err) {
    console.error("restaurant update:", err);
    return res.status(500).json({ success: false, message: "Server error.", debug: err.message });
  }
}

router.patch("/api/restaurants/:id", requireRestaurantAccess, updateRestaurant);
router.put("/api/restaurants/:id", requireRestaurantAccess, updateRestaurant);

router.delete("/api/restaurants/:id", requireRestaurantAccess, async (req, res) => {
  try {
    const { error } = await db.from("restaurants").delete().eq("id", req.params.id);
    if (error) {
      console.error("restaurant delete:", error);
      return res.status(500).json({ success: false, message: error.message, code: error.code });
    }
    return res.json({ success: true });
  } catch (err) {
    console.error("restaurant delete:", err);
    return res.status(500).json({ success: false, message: "Server error.", debug: err.message });
  }
});

router.post("/api/restaurant-login", rateLimit(), async (req, res) => {
  try {
    const { restaurantId, password } = req.body || {};
    if (!restaurantId || !password) {
      return res.status(400).json({ success: false, message: "Restaurant ID and password required." });
    }

    const { data: restaurant, error } = await db
      .from("restaurants")
      .select("id, name, email, password, is_premium, status, service_mode")
      .eq("id", restaurantId)
      .maybeSingle();

    if (error) {
      console.error("restaurant-login db error:", error);
      return res.status(500).json({ success: false, message: "Server error.", debug: error.message, code: error.code });
    }
    if (!restaurant) return res.status(404).json({ success: false, message: "Restaurant not found." });
    const ok = await passwordMatches(password, restaurant.password);
    if (!ok) return res.status(401).json({ success: false, message: "Incorrect password." });

    return res.json({
      success: true,
      token: signToken({ role: "owner", sub: restaurant.id }),
      restaurant: {
        id: restaurant.id,
        name: restaurant.name,
        email: restaurant.email,
        isPremium: restaurant.is_premium,
        status: restaurant.status,
        serviceMode: restaurant.service_mode || "waiter",
      },
    });
  } catch (err) {
    console.error("restaurant-login:", err);
    return res.status(500).json({ success: false, message: "Server error.", debug: err.message });
  }
});

router.post("/api/owner-change-password", rateLimit(), async (req, res) => {
  try {
    const { restaurantId, currentPassword, newPassword } = req.body || {};
    const auth = readAuth(req);
    if (!isOwnerOrAdminForRestaurant(auth, restaurantId)) {
      return res.status(auth ? 403 : 401).json({ success: false, message: "You cannot change this restaurant's credentials." });
    }
    if (!restaurantId || !currentPassword || !newPassword) {
      return res.status(400).json({ success: false, message: "Missing fields." });
    }
    if (String(newPassword).length < 6) {
      return res.status(400).json({ success: false, message: "Password must be at least 6 characters." });
    }

    const { data: restaurant } = await db.from("restaurants").select("id, password").eq("id", restaurantId).maybeSingle();
    if (!restaurant) return res.status(404).json({ success: false, message: "Restaurant not found." });

    const ok = await passwordMatches(currentPassword, restaurant.password);
    if (!ok) return res.status(401).json({ success: false, message: "Current password is incorrect." });

    const hash = await bcrypt.hash(String(newPassword), 10);
    const { error } = await db
      .from("restaurants")
      .update({ password: hash, updated_at: new Date().toISOString() })
      .eq("id", restaurantId);
    if (error) throw error;
    return res.json({ success: true, message: "Password updated." });
  } catch (err) {
    console.error("owner-change-password:", err);
    return res.status(500).json({ success: false, message: "Server error.", debug: err.message });
  }
});

router.post("/api/owner-change-pin", rateLimit(), async (req, res) => {
  try {
    const { restaurantId, newPin } = req.body || {};
    const auth = readAuth(req);
    if (!isOwnerOrAdminForRestaurant(auth, restaurantId)) {
      return res.status(auth ? 403 : 401).json({ success: false, message: "You cannot change this restaurant's credentials." });
    }
    if (!restaurantId || !newPin) {
      return res.status(400).json({ success: false, message: "Missing fields." });
    }
    if (!/^\d{4}$/.test(String(newPin))) {
      return res.status(400).json({ success: false, message: "PIN must be exactly 4 digits." });
    }

    const { data: restaurant } = await db.from("restaurants").select("id").eq("id", restaurantId).maybeSingle();
    if (!restaurant) return res.status(404).json({ success: false, message: "Restaurant not found." });

    const pinHash = await bcrypt.hash(String(newPin), 10);
    const { error } = await db
      .from("restaurants")
      .update({ pin: pinHash, updated_at: new Date().toISOString() })
      .eq("id", restaurantId);
    if (error) throw error;
    return res.json({ success: true, message: "PIN updated." });
  } catch (err) {
    console.error("owner-change-pin:", err);
    return res.status(500).json({ success: false, message: "Server error.", debug: err.message });
  }
});

export default router;
