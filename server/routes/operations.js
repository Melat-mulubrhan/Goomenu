import { Router } from "express";
import crypto from "crypto";
import bcrypt from "bcrypt";
import { db } from "../db.js";
import { rateLimit, readAuth, requireRestaurantAccess, signToken } from "../security.js";
import { recordStaffAction } from "../staffAudit.js";
import {
  authorizeRestaurantRole,
  getAssignedTables,
  normalizeStaffRole,
} from "../staffAuth.js";

const router = Router();
const PIN_LOCKOUT_MS = 15 * 60 * 1000;
const MAX_PIN_ATTEMPTS = 5;

function staffForRestaurant(rows, restaurantId) {
  return (rows || [])
    .map((row) => {
      const member = row?.member;
      if (!member || typeof member !== "object" || Array.isArray(member)) return row;
      return {
        ...member,
        id: member.id ?? row.id,
        restaurant_id: row.restaurant_id ?? row.restaurantId ?? member.restaurant_id ?? member.restaurantId,
        created_at: member.created_at ?? member.createdAt ?? row.created_at,
        updated_at: member.updated_at ?? row.updated_at,
      };
    })
    .filter(
      (row) => row && String(row.restaurant_id || row.restaurantId) === String(restaurantId)
    );
}

function stripSensitiveStaff(row) {
  if (!row || typeof row !== "object") return row;
  const safe = { ...row };
  for (const key of ["pin", "pin_hash", "password", "password_hash", "credential_hash", "auth_version"]) {
    delete safe[key];
  }
  return safe;
}

function publicStaffMember(row) {
  if (!row || typeof row !== "object") return {};
  return {
    ...(row.id != null ? { id: String(row.id) } : {}),
    ...(typeof row.name === "string" ? { name: row.name } : {}),
    ...(typeof row.role === "string" ? { role: row.role } : {}),
    ...(typeof row.status === "string" ? { status: row.status } : {}),
  };
}

async function restaurantExists(restaurantId) {
  const { data } = await db.from("restaurants").select("id").eq("id", restaurantId).maybeSingle();
  return !!data;
}

async function fetchStaffFromStorage(restaurantId) {
  const { data, error } = await db.from("staff").select("*");
  if (error) throw error;
  return staffForRestaurant(data, restaurantId);
}

async function persistStaffMember(restaurantId, row) {
  const { data: existingRows, error: readError } = await db.from("staff").select("*");
  if (readError) throw readError;
  const existing = staffForRestaurant(existingRows, restaurantId)
    .find((staff) => String(staff.id) === String(row.id));
  const result = existing
    ? await db.from("staff").update({ ...existing, ...row }).eq("id", row.id).eq("restaurant_id", restaurantId)
    : await db.from("staff").insert(row);
  if (result.error) throw result.error;
  return { existing };
}

async function clearLegacyStaffPin(restaurantId, staffId, legacyPin, replacementHash = null, authenticatedCredential = legacyPin) {
  const { data: rows, error: readError } = await db.from("staff").select("*");
  if (readError) throw readError;
  const storedRow = (rows || []).find((row) =>
    staffForRestaurant([row], restaurantId).some((member) => String(member.id) === String(staffId))
  );
  if (!storedRow) return false;

  const nestedMember = storedRow.member && typeof storedRow.member === "object" &&
    !Array.isArray(storedRow.member);
  const credentialPatch = {
    pin: null,
    ...(replacementHash
      ? { pin_hash: replacementHash, credential_hash: null, password_hash: null }
      : {}),
  };
  const patch = nestedMember
    ? { pin: null, member: { ...storedRow.member, ...credentialPatch } }
    : credentialPatch;
  let update = db.from("staff").update(patch);
  if (storedRow.id != null) update = update.eq("id", storedRow.id);
  else if (storedRow._id != null) update = update.eq("_id", storedRow._id);
  else return false;
  if (storedRow.restaurant_id != null) {
    update = update.eq("restaurant_id", storedRow.restaurant_id);
  } else if (storedRow.restaurantId != null) {
    update = update.eq("restaurantId", storedRow.restaurantId);
  } else if (nestedMember && storedRow.member.restaurant_id != null) {
    update = update.eq("member.restaurant_id", storedRow.member.restaurant_id);
  } else if (nestedMember && storedRow.member.restaurantId != null) {
    update = update.eq("member.restaurantId", storedRow.member.restaurantId);
  } else {
    update = update.eq("restaurant_id", restaurantId);
  }
  update = update.eq(nestedMember ? "member.pin" : "pin", legacyPin);

  const { data, error } = await update;
  if (error) throw error;
  if (data?.length) return true;

  const current = await findStaffMember(restaurantId, staffId);
  if (!current) return false;
  const currentHash = current?.credential_hash || current?.pin_hash || current?.password_hash;
  if (current.pin != null) return false;
  return typeof currentHash === "string" && bcrypt.compare(authenticatedCredential, currentHash);
}

async function removeStaffMemberFromStorage(restaurantId, staffId) {
  const { error } = await db.from("staff")
    .delete()
    .eq("id", staffId)
    .eq("restaurant_id", restaurantId);
  if (error) throw error;
}

router.post(
  "/api/staff/:restaurantId/login",
  rateLimit(),
  rateLimit(MAX_PIN_ATTEMPTS, PIN_LOCKOUT_MS, (req) => {
    const identifier = String(req.body?.identifier || req.body?.staffId || "").trim().toLowerCase();
    return `${req.ip}:${req.params.restaurantId}:${identifier}`;
  }),
  async (req, res) => {
  const restaurantId = String(req.params.restaurantId);
  const identifier = String(req.body?.identifier || req.body?.staffId || "").trim();
  const credential = req.body?.credential ?? req.body?.pin;
  if (!identifier || identifier.length > 128 || typeof credential !== "string" ||
      credential.length < 4 || credential.length > 128) {
    return res.status(400).json({ success: false, message: "Staff ID or username and PIN or password are required." });
  }

  try {
    const { data: rows, error } = await db.from("staff").select("*");
    if (error) throw error;
    const staff = staffForRestaurant(rows, restaurantId)
      .find((member) =>
        String(member.id).toLowerCase() === identifier.toLowerCase() ||
        String(member.username || "").toLowerCase() === identifier.toLowerCase()
      );
    const active = staff && !["inactive", "disabled", "terminated"].includes(
      String(staff.status || "Active").toLowerCase()
    );
    const storedHash = staff?.credential_hash || staff?.pin_hash || staff?.password_hash;
    const hasStoredHash = typeof storedHash === "string" && storedHash.length > 0;
    let matches = active && hasStoredHash
      ? await bcrypt.compare(credential, storedHash)
      : false;
    const legacyCredential = typeof staff?.pin === "string" && String(staff.pin).trim() !== "" ? staff.pin : null;
    if (active && !hasStoredHash && legacyCredential) {
      const submitted = Buffer.from(String(credential));
      const stored = Buffer.from(String(legacyCredential));
      if (submitted.length === stored.length) {
        matches = crypto.timingSafeEqual(submitted, stored);
      }
    }
    if (!staff || !hasStoredHash && !legacyCredential) {
      await bcrypt.compare(credential, "$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy");
    }

    if (!matches) {
      return res.status(401).json({ success: false, message: "Invalid staff ID or PIN." });
    }

    const staffRole = normalizeStaffRole(staff.role);
    if (!["waiter", "kitchen", "manager"].includes(staffRole)) {
      return res.status(403).json({ success: false, message: "This account does not have access to staff dashboards." });
    }
    if (legacyCredential) {
      const replacementHash = hasStoredHash ? null : await bcrypt.hash(credential, 12);
      if (!(await clearLegacyStaffPin(restaurantId, staff.id, legacyCredential, replacementHash, credential))) {
        return res.status(401).json({ success: false, message: "Invalid staff ID or PIN." });
      }
    }
    const authVersion = Number(staff.auth_version || 0);
    await recordStaffAction({
      restaurantId,
      actorId: staff.id,
      actorRole: staffRole,
      action: "staff.login",
      targetId: staff.id,
      ip: req.ip,
    });
    const token = signToken({ role: "staff", sub: String(staff.id), restaurantId, staffRole, authVersion }, 8 * 60 * 60);
    return res.json({
      success: true,
      token,
      staff: publicStaffMember(staff),
      staffRole,
      assignedTableIds: Array.isArray(staff.assigned_table_ids) ? staff.assigned_table_ids : [],
    });
  } catch {
    console.error("staff login failed.");
    return res.status(500).json({ success: false, message: "Server error." });
  }
  }
);

async function findStaffMember(restaurantId, staffId) {
  const { data: rows, error } = await db.from("staff").select("*");
  if (error) throw error;
  return staffForRestaurant(rows, restaurantId)
    .find((member) => String(member.id) === String(staffId)) || null;
}

router.get("/api/staff/:restaurantId/session", async (req, res) => {
  try {
    const { restaurantId } = req.params;
    const access = await authorizeRestaurantRole(req, res, restaurantId, ["waiter", "kitchen", "manager"]);
    if (!access) return;
    if (!access.staff) {
      return res.json({ success: true, principalRole: access.auth.role, staff: null });
    }
    const tables = await getAssignedTables(restaurantId, access.staff);
    return res.json({
      success: true,
      principalRole: access.staffRole,
      staff: {
        ...publicStaffMember(access.staff),
        assignedTableIds: tables.map((table) => String(table.id ?? table._id)),
        assignedTables: tables.map((table) => ({
          id: String(table.id ?? table._id),
          name: table.name,
          tableNumber: table.table_number ?? table.tableNumber,
        })),
      },
    });
  } catch (error) {
    console.error("staff session:", error);
    return res.status(500).json({ success: false, message: "Server error." });
  }
});

async function attendanceManagerAccess(req, res, restaurantId) {
  const auth = readAuth(req);
  if (!auth) {
    res.status(401).json({ success: false, message: "Authentication required." });
    return null;
  }
  if (auth.role === "admin") return auth;
  if (auth.role === "owner") {
    if (String(auth.sub) !== String(restaurantId)) {
      res.status(403).json({ success: false, message: "You cannot access this restaurant's attendance." });
      return null;
    }
    return auth;
  }
  if (auth.role === "staff" && String(auth.restaurantId) === String(restaurantId)) {
    const staff = await findStaffMember(restaurantId, auth.sub);
    if (staff && !["inactive", "disabled", "terminated"].includes(String(staff.status || "Active").toLowerCase()) &&
        String(staff.role || "").toLowerCase() === "manager") {
      return auth;
    }
  }
  res.status(403).json({ success: false, message: "You cannot access this restaurant's attendance." });
  return null;
}

// Public staff list (for QR scans / clock-in screens, without sensitive PINs)
router.get("/api/staff/:restaurantId/public", rateLimit(), async (req, res) => {
  try {
    const { restaurantId } = req.params;
    if (!(await restaurantExists(restaurantId))) {
      return res.status(404).json({ success: false, message: "Restaurant not found." });
    }
    const staff = (await fetchStaffFromStorage(restaurantId)).map(publicStaffMember);
    return res.json({ success: true, staff });
  } catch (err) {
    console.error("staff public list:", err);
    return res.status(500).json({ success: false, message: "Server error." });
  }
});

// Authenticated staff list (for Owner Dashboard / Staff Management)
router.get("/api/staff/:restaurantId", async (req, res) => {
  try {
    const { restaurantId } = req.params;
    const access = await authorizeRestaurantRole(req, res, restaurantId, ["manager"]);
    if (!access) return;
    if (!(await restaurantExists(restaurantId))) {
      return res.status(404).json({ success: false, message: "Restaurant not found." });
    }
    const staff = (await fetchStaffFromStorage(restaurantId)).map(stripSensitiveStaff);
    return res.json(staff);
  } catch (err) {
    console.error("staff list:", err);
    return res.status(500).json({ success: false, message: "Server error." });
  }
});

router.get("/api/staff/:restaurantId/audit", async (req, res) => {
  try {
    const { restaurantId } = req.params;
    const access = await authorizeRestaurantRole(req, res, restaurantId, ["manager"]);
    if (!access) return;
    const { data, error } = await db.from("staff_audit_logs").select("*");
    if (error) throw error;
    const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 200);
    const entries = (data || [])
      .filter((entry) => String(entry.restaurant_id) === String(restaurantId))
      .sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")))
      .slice(0, limit);
    return res.json({ success: true, entries });
  } catch (error) {
    console.error("staff audit list:", error);
    return res.status(500).json({ success: false, message: "Server error." });
  }
});

// Add or update staff member
router.post("/api/staff/:restaurantId", async (req, res) => {
  try {
    const { restaurantId } = req.params;
    const access = await authorizeRestaurantRole(req, res, restaurantId, ["manager"]);
    if (!access) return;
    const member = req.body?.member || req.body;
    if (!member?.name || !String(member.name).trim()) {
      return res.status(400).json({ success: false, message: "Staff name is required." });
    }
    if (!member?.role || !String(member.role).trim()) {
      return res.status(400).json({ success: false, message: "Staff role is required." });
    }
    if (!(await restaurantExists(restaurantId))) {
      return res.status(404).json({ success: false, message: "Restaurant not found." });
    }

    const staffId = String(member.id || `EMP-${crypto.randomUUID()}`);
    const currentStaff = (await fetchStaffFromStorage(restaurantId))
      .find((staff) => String(staff.id) === staffId);
    const username = String(member.username || currentStaff?.username || "").trim();
    if (username && !/^[a-zA-Z0-9._-]{3,32}$/.test(username)) {
      return res.status(400).json({ success: false, message: "Username must be 3–32 letters, numbers, dots, underscores, or hyphens." });
    }
    const usernameTaken = username && (await fetchStaffFromStorage(restaurantId)).some((staff) =>
      String(staff.id) !== staffId && String(staff.username || "").toLowerCase() === username.toLowerCase()
    );
    if (usernameTaken) {
      return res.status(409).json({ success: false, message: "That username is already assigned in this restaurant." });
    }
    if (access.staffRole === "manager" &&
        normalizeStaffRole(member.role) === "manager" &&
        normalizeStaffRole(currentStaff?.role) !== "manager") {
      return res.status(403).json({ success: false, message: "Managers cannot assign the manager role." });
    }
    const hasCredential = member.credential !== undefined && member.credential !== null && String(member.credential) !== "";
    const credential = hasCredential ? String(member.credential) : String(member.pin || "");
    if (hasCredential && credential.length < 8) {
      return res.status(400).json({ success: false, message: "Staff passwords must be at least 8 characters." });
    }
    if (!hasCredential && credential && !/^\d{6,12}$/.test(credential)) {
      return res.status(400).json({ success: false, message: "New staff PINs must contain 6–12 digits." });
    }
    if (!currentStaff && !credential) {
      return res.status(400).json({ success: false, message: "A 6-digit PIN or password is required for new staff." });
    }
    const requestedTableIds = member.assigned_table_ids ?? currentStaff?.assigned_table_ids ?? [];
    if (!Array.isArray(requestedTableIds) || requestedTableIds.length > 200) {
      return res.status(400).json({ success: false, message: "Assigned tables must be a list of at most 200 table IDs." });
    }
    const assignedTableIds = [...new Set(requestedTableIds.map(String))];
    if (normalizeStaffRole(member.role) === "waiter" && assignedTableIds.length) {
      const { data: tableRows, error: tableError } = await db.from("tables").select("id, restaurant_id");
      if (tableError) throw tableError;
      const restaurantTableIds = new Set((tableRows || [])
        .filter((table) => String(table.restaurant_id ?? table.restaurantId) === String(restaurantId))
        .map((table) => String(table.id ?? table._id)));
      if (assignedTableIds.some((tableId) => !restaurantTableIds.has(tableId))) {
        return res.status(400).json({ success: false, message: "One or more assigned tables do not belong to this restaurant." });
      }
    }
    const now = new Date().toISOString();
    const row = {
      restaurant_id: String(restaurantId),
      id: staffId,
      ...(username ? { username } : {}),
      name: String(member.name).trim(),
      role: String(member.role).trim(),
      assigned_table_ids: normalizeStaffRole(member.role) === "waiter" ? assignedTableIds : [],
      phone: member.phone || "",
      ...(credential ? { pin_hash: await bcrypt.hash(credential, 12), credential_hash: null, password_hash: null, pin: null } : {}),
      ...(!credential && (currentStaff?.pin_hash || currentStaff?.password_hash)
        ? { pin_hash: currentStaff.pin_hash || currentStaff.password_hash, password_hash: null, pin: null }
        : {}),
      ...(!credential && !currentStaff?.pin_hash && !currentStaff?.password_hash && currentStaff?.credential_hash
        ? { pin_hash: currentStaff.credential_hash, credential_hash: null, pin: null }
        : {}),
      ...(!credential && !currentStaff?.pin_hash && !currentStaff?.password_hash && !currentStaff?.credential_hash && typeof currentStaff?.pin === "string"
        ? { pin_hash: await bcrypt.hash(currentStaff.pin, 12), credential_hash: null, pin: null }
        : {}),
      auth_version: credential ? Number(currentStaff?.auth_version || 0) + 1 : Number(currentStaff?.auth_version || 0),
      daily_rate: member.dailyRate ?? member.daily_rate ?? null,
      dailyRate: member.dailyRate ?? member.daily_rate ?? null,
      monthly_salary: member.monthlySalary ?? member.monthly_salary ?? null,
      monthlySalary: member.monthlySalary ?? member.monthly_salary ?? null,
      shift: member.shift || "Morning",
      status: member.status || "Active",
      join_date: member.joinDate || member.join_date || now.split("T")[0],
      joinDate: member.joinDate || member.join_date || now.split("T")[0],
      created_at: member.createdAt || member.created_at || now,
      ...(member.faceData !== undefined ? { faceData: member.faceData } : {}),
      ...(member.faceDescriptor !== undefined ? { faceDescriptor: member.faceDescriptor } : {}),
      ...(member.eyeColor !== undefined ? { eyeColor: member.eyeColor } : {}),
      ...(member.hasLenses !== undefined ? { hasLenses: member.hasLenses } : {}),
      updated_at: now,
    };

    await persistStaffMember(restaurantId, row);
    await recordStaffAction({
      restaurantId,
      actorId: access.auth.sub,
      actorRole: access.staffRole || access.auth.role,
      action: currentStaff ? (credential ? "staff.credentials.reset" : "staff.updated") : "staff.created",
      targetId: staffId,
      details: { role: row.role, username: row.username || null },
      ip: req.ip,
    });
    return res.json({ success: true, member: stripSensitiveStaff(row) });
  } catch (err) {
    console.error("staff create:", err);
    return res.status(500).json({ success: false, message: "Server error." });
  }
});

router.patch("/api/staff/:restaurantId/:staffId/status", async (req, res) => {
  try {
    const { restaurantId, staffId } = req.params;
    const access = await authorizeRestaurantRole(req, res, restaurantId, ["manager"]);
    if (!access) return;
    const target = await findStaffMember(restaurantId, staffId);
    if (!target) return res.status(404).json({ success: false, message: "Staff member not found." });
    if (access.staffRole === "manager" && normalizeStaffRole(target.role) === "manager") {
      return res.status(403).json({ success: false, message: "Managers cannot deactivate another manager." });
    }
    const status = req.body?.status === "Active" ? "Active" : "Inactive";
    const { error } = await db.from("staff").update({ status, auth_version: Number(target.auth_version || 0) + 1, updated_at: new Date().toISOString() })
      .eq("id", staffId).eq("restaurant_id", restaurantId);
    if (error) throw error;
    await recordStaffAction({
      restaurantId,
      actorId: access.auth.sub,
      actorRole: access.staffRole || access.auth.role,
      action: status === "Active" ? "staff.activated" : "staff.deactivated",
      targetId: staffId,
      ip: req.ip,
    });
    return res.json({ success: true, status });
  } catch (error) {
    console.error("staff status update:", error);
    return res.status(500).json({ success: false, message: "Server error." });
  }
});

// Delete staff member (legacy endpoint)
router.delete("/api/staff/:restaurantId/:staffId", async (req, res) => {
  try {
    const { restaurantId, staffId } = req.params;
    const access = await authorizeRestaurantRole(req, res, restaurantId, ["manager"]);
    if (!access) return;
    if (access.staffRole === "manager") {
      const target = await findStaffMember(restaurantId, staffId);
      if (normalizeStaffRole(target?.role) === "manager") {
        return res.status(403).json({ success: false, message: "Managers cannot remove another manager." });
      }
    }
    await removeStaffMemberFromStorage(restaurantId, staffId);
    return res.json({ success: true });
  } catch (err) {
    console.error("staff delete:", err);
    return res.status(500).json({ success: false, message: "Server error." });
  }
});

router.get("/api/payroll/:restaurantId", requireRestaurantAccess, async (req, res) => {
  try {
    const { restaurantId } = req.params;
    const { data, error } = await db.from("payroll_entries").select("*");
    if (error) throw error;
    const entries = (data || [])
      .filter((entry) => String(entry.restaurant_id) === String(restaurantId))
      .map((entry) => {
        const safeEntry = { ...entry };
        delete safeEntry._id;
        return safeEntry;
      });
    return res.json({ success: true, entries });
  } catch (error) {
    console.error("payroll list:", error);
    return res.status(500).json({ success: false, message: "Server error." });
  }
});

router.post("/api/payroll/:restaurantId", requireRestaurantAccess, async (req, res) => {
  try {
    const { restaurantId } = req.params;
    const entry = req.body?.entry || req.body;
    const employeeId = typeof entry?.employeeId === "string" ? entry.employeeId.trim() : "";
    const month = typeof entry?.month === "string" ? entry.month : "";
    const bonus = Number(entry?.bonus ?? 0);
    const deduction = Number(entry?.deduction ?? 0);
    const status = entry?.status ?? "Pending";
    if (!employeeId || employeeId.length > 128 ||
        !/^\d{4}-(0[1-9]|1[0-2])$/.test(month) ||
        !Number.isFinite(bonus) || bonus < 0 || bonus > 1_000_000_000 ||
        !Number.isFinite(deduction) || deduction < 0 || deduction > 1_000_000_000 ||
        !["Pending", "Paid"].includes(status)) {
      return res.status(400).json({ success: false, message: "Invalid payroll entry." });
    }

    const staff = await findStaffMember(restaurantId, employeeId);
    if (!staff) return res.status(404).json({ success: false, message: "Staff member not found." });

    const id = `PAY-${crypto.createHash("sha256")
      .update(`${restaurantId}:${employeeId}:${month}`)
      .digest("hex")}`;
    const now = new Date().toISOString();
    const savedEntry = {
      id,
      restaurant_id: String(restaurantId),
      employeeId,
      month,
      bonus,
      deduction,
      status,
      paymentDate: status === "Paid" ? now : null,
      updatedAt: now,
    };
    const { error } = await db.from("payroll_entries").upsert(savedEntry, { onConflict: "id" });
    if (error) throw error;
    return res.json({ success: true, entry: savedEntry });
  } catch (error) {
    console.error("payroll save:", error);
    return res.status(500).json({ success: false, message: "Server error." });
  }
});

router.get("/api/attendance/:restaurantId", async (req, res) => {
  try {
    const { restaurantId } = req.params;
    if (!(await attendanceManagerAccess(req, res, restaurantId))) return;
    const { data, error } = await db.from("attendance_records").select("*");
    if (error) {
      console.error("attendance list:", error);
      return res.status(500).json({ success: false, message: "Server error." });
    }
    const records = (data || [])
      .filter((row) => String(row.restaurant_id) === String(restaurantId))
      .sort((a, b) => String(b.timestamp || "").localeCompare(String(a.timestamp || "")));
    return res.json({ success: true, records });
  } catch (err) {
    console.error("attendance list:", err);
    return res.status(500).json({ success: false, message: "Server error." });
  }
});

router.get("/api/attendance/:restaurantId/today", async (req, res) => {
  try {
    const { restaurantId } = req.params;
    const auth = readAuth(req);
    if (!auth) return res.status(401).json({ success: false, message: "Authentication required." });
    if (auth.role === "staff" && String(auth.restaurantId) !== String(restaurantId)) {
      return res.status(403).json({ success: false, message: "You cannot access this restaurant's attendance." });
    }
    if (auth.role !== "staff" && auth.role !== "admin" &&
        !(auth.role === "owner" && String(auth.sub) === String(restaurantId))) {
      return res.status(403).json({ success: false, message: "You cannot access this restaurant's attendance." });
    }
    if (auth.role === "staff") {
      const staff = await findStaffMember(restaurantId, auth.sub);
      if (!staff || ["inactive", "disabled", "terminated"].includes(String(staff.status || "Active").toLowerCase())) {
        return res.status(403).json({ success: false, message: "Staff membership is not active." });
      }
    }
    const today = new Date().toISOString().slice(0, 10);
    const { data: rows, error } = await db.from("attendance_records").select("*");
    if (error) throw error;
    const records = (rows || []).filter((row) =>
      String(row.restaurant_id) === String(restaurantId) &&
      String(row.date) === today &&
      (auth.role !== "staff" || String(row.staff_id || row.staffId) === String(auth.sub))
    );
    const safeRecords = records.map((record) => {
      const safe = { ...record };
      delete safe.photo;
      return safe;
    });
    return res.json({ success: true, records: safeRecords });
  } catch (error) {
    console.error("attendance today:", error);
    return res.status(500).json({ success: false, message: "Server error." });
  }
});

router.post("/api/attendance/:restaurantId", rateLimit(), async (req, res) => {
  try {
    const { restaurantId } = req.params;
    const body = req.body || {};
    const auth = readAuth(req);
    if (!auth) return res.status(401).json({ success: false, message: "Authentication required." });
    if (auth.role !== "staff") {
      return res.status(403).json({ success: false, message: "Staff sign-in is required to record attendance." });
    }
    if (String(auth.restaurantId) !== String(restaurantId)) {
      return res.status(403).json({ success: false, message: "You cannot record attendance for this restaurant." });
    }
    const staffId = String(auth.sub);
    if (body.staffId != null && String(body.staffId) !== staffId) {
      return res.status(403).json({ success: false, message: "Staff can only record their own attendance." });
    }
    const action = body.action;
    const photo = body.photo;

    if (!(await restaurantExists(restaurantId))) {
      return res.status(404).json({ success: false, message: "Restaurant not found." });
    }
    if (!staffId || staffId.length > 128) {
      return res.status(400).json({ success: false, message: "Staff member is required." });
    }
    const supportedActions = ["check-in", "check-out", "break-start", "break-end", "correction-request"];
    if (!supportedActions.includes(action)) {
      return res.status(400).json({ success: false, message: "Unsupported attendance action." });
    }
    if (photo != null && (typeof photo !== "string" || photo.length > 900_000)) {
      return res.status(413).json({ success: false, message: "Photo is too large. Try again closer to the camera." });
    }

    const staff = await findStaffMember(restaurantId, staffId);
    if (!staff || ["inactive", "disabled", "terminated"].includes(String(staff.status || "Active").toLowerCase())) {
      return res.status(403).json({ success: false, message: "Staff membership is not active for this restaurant." });
    }

    const now = new Date();
    const timestamp = now.toISOString();
    const today = timestamp.slice(0, 10);
    const time = now.toLocaleTimeString();

    const { data: existingRows, error: existingError } = await db.from("attendance_records").select("*");
    if (existingError) throw existingError;
    const existing = (existingRows || []).find(
      (row) =>
        String(row.restaurant_id) === String(restaurantId) &&
        String(row.staff_id || row.staffId) === String(staffId) &&
        String(row.date) === today
    );
    if (["break-start", "break-end", "correction-request"].includes(action)) {
      if (auth.role !== "staff") {
        return res.status(403).json({ success: false, message: "This action is available only to the authenticated staff member." });
      }
      if (!existing || existing.voided) {
        return res.status(409).json({ success: false, message: "Check in before updating this attendance record." });
      }
      if (existing.checked_out === true || existing.checkedOut === true) {
        return res.status(409).json({ success: false, message: "The shift is already checked out." });
      }
      const audit = [
        ...(Array.isArray(existing.audit) ? existing.audit : []),
        { action, actor_id: staffId, actor_role: auth.role, at: timestamp },
      ];
      const update = { updated_at: timestamp, audit };
      if (action === "break-start") {
        if (existing.break_start_at) {
          return res.status(409).json({ success: false, message: "A break is already in progress." });
        }
        update.break_start_at = timestamp;
        update.breakStart = time;
      } else if (action === "break-end") {
        if (!existing.break_start_at) {
          return res.status(409).json({ success: false, message: "Start a break before returning from it." });
        }
        const breakStart = existing.break_start_at;
        const breaks = Array.isArray(existing.breaks) ? [...existing.breaks] : [];
        breaks.push({ start_at: breakStart, end_at: timestamp });
        update.break_start_at = null;
        update.breakStart = null;
        update.breaks = breaks;
      } else {
        if (existing.correction_requested) {
          return res.status(409).json({ success: false, message: "A correction request is already pending." });
        }
        update.correction_requested = true;
        update.correctionRequested = true;
      }
      const { data: saved, error } = await db.from("attendance_records")
        .update(update)
        .eq("id", existing.id)
        .eq("restaurant_id", restaurantId)
        .single();
      if (error) throw error;
      return res.json({ success: true, record: { ...saved, photo: undefined, check_out_photo: undefined } });
    }
    if (action === "check-in") {
      if (existing) return res.status(409).json({ success: false, message: "Already checked in today." });
      const recordId = `ATT-${crypto.createHash("sha256").update(`${restaurantId}:${staffId}:${today}`).digest("hex").slice(0, 32)}`;
      const record = {
        _id: recordId,
        id: recordId,
        restaurant_id: String(restaurantId),
        staff_id: String(staffId),
        staffId: String(staffId),
        staff_name: staff.name,
        staffName: staff.name,
        staff_role: staff.role,
        staffRole: staff.role,
        ...(photo ? { photo } : {}),
        timestamp,
        check_in_at: timestamp,
        checkInTime: time,
        date: today,
        time,
        status: "Present",
        checked_in: true,
        checkedIn: true,
        checked_out: false,
        checkedOut: false,
        audit: [{ action: "check-in", actor_id: auth.role === "staff" ? staffId : String(auth.sub), actor_role: auth.role, at: timestamp }],
        created_at: timestamp,
        updated_at: timestamp,
      };
      const { error } = await db.from("attendance_records").insert(record);
      if (error) {
        if (error.code === 11000) return res.status(409).json({ success: false, message: "Already checked in today." });
        throw error;
      }
      return res.json({ success: true, record: { ...record, photo: undefined } });
    }

    if (!existing || existing.checked_out === true || existing.checkedOut === true) {
      return res.status(409).json({ success: false, message: existing ? "Already checked out today." : "Check in before checking out." });
    }
    const updated = {
      checked_out: true,
      checkedOut: true,
      check_out_at: timestamp,
      checkOutTime: time,
      checkOutTimestamp: timestamp,
      updated_at: timestamp,
      ...(photo ? { check_out_photo: photo } : {}),
      audit: [
        ...(Array.isArray(existing.audit) ? existing.audit : []),
        { action: "check-out", actor_id: auth.role === "staff" ? staffId : String(auth.sub), actor_role: auth.role, at: timestamp },
      ],
    };
    const { data: saved, error } = await db.from("attendance_records")
      .update(updated)
      .eq("id", existing.id)
      .eq("restaurant_id", restaurantId)
      .eq("checked_out", false)
      .single();
    if (error) {
      if (error.code === 11000 || error.code === "PGRST116") {
        return res.status(409).json({ success: false, message: "Already checked out today." });
      }
      throw error;
    }
    return res.json({ success: true, record: { ...saved, photo: undefined, check_out_photo: undefined } });
  } catch (err) {
    console.error("attendance update:", err);
    return res.status(500).json({ success: false, message: "Server error." });
  }
});

router.patch("/api/attendance/:restaurantId/:recordId", async (req, res) => {
  try {
    const { restaurantId, recordId } = req.params;
    const auth = await attendanceManagerAccess(req, res, restaurantId);
    if (!auth) return;
    const action = req.body?.action;
    if (!["void", "delete-photo"].includes(action)) {
      return res.status(400).json({ success: false, message: "Unsupported attendance change." });
    }
    if (action === "delete-photo" && req.body?.photoType != null &&
        !["check-in", "check-out"].includes(req.body.photoType)) {
      return res.status(400).json({ success: false, message: "Photo type must be check-in or check-out." });
    }
    const { data: rows, error: readError } = await db.from("attendance_records").select("*");
    if (readError) throw readError;
    const record = (rows || []).find((row) =>
      String(row.id) === String(recordId) && String(row.restaurant_id) === String(restaurantId)
    );
    if (!record) return res.status(404).json({ success: false, message: "Attendance record not found." });

    const timestamp = new Date().toISOString();
    const auditEntry = {
      action: action === "void" ? "void" : "delete-photo",
      actor_id: String(auth.sub),
      actor_role: auth.role,
      at: timestamp,
      ...(req.body?.photoType ? { photo_type: req.body.photoType } : {}),
    };
    const update = {
      updated_at: timestamp,
      audit: [...(Array.isArray(record.audit) ? record.audit : []), auditEntry],
    };
    if (action === "void") {
      update.voided = true;
      update.checked_in = false;
      update.checkedIn = false;
      update.status = "Voided";
    } else if (req.body?.photoType === "check-in") {
      update.photo = null;
    } else if (req.body?.photoType === "check-out") {
      update.check_out_photo = null;
    } else {
      update.photo = null;
      update.check_out_photo = null;
    }
    const { data: saved, error } = await db.from("attendance_records")
      .update(update)
      .eq("id", recordId)
      .eq("restaurant_id", restaurantId)
      .single();
    if (error) throw error;
    return res.json({ success: true, record: saved });
  } catch (error) {
    console.error("attendance moderation:", error);
    return res.status(500).json({ success: false, message: "Server error." });
  }
});

export default router;
