import { db } from "./db.js";
import { readAuth } from "./security.js";

export function normalizeStaffRole(role) {
  const normalized = String(role || "").trim().toLowerCase();
  if (normalized === "waiter") return "waiter";
  if (["chef", "cook", "kitchen", "kitchen staff"].includes(normalized)) return "kitchen";
  if (normalized === "manager") return "manager";
  return "staff";
}

function staffForRestaurant(rows, restaurantId) {
  return (rows || [])
    .map((row) => {
      const member = row?.member;
      if (!member || typeof member !== "object" || Array.isArray(member)) return row;
      return {
        ...member,
        id: member.id ?? row.id,
        restaurant_id: row.restaurant_id ?? row.restaurantId ?? member.restaurant_id ?? member.restaurantId,
      };
    })
    .filter((row) => row && String(row.restaurant_id || row.restaurantId) === String(restaurantId));
}

export async function findActiveStaff(restaurantId, staffId) {
  const { data: rows, error } = await db.from("staff").select("*");
  if (error) throw error;
  const staff = staffForRestaurant(rows, restaurantId)
    .find((member) => String(member.id) === String(staffId));
  if (!staff || ["inactive", "disabled", "terminated"].includes(
    String(staff.status || "Active").toLowerCase()
  )) {
    return null;
  }
  return staff;
}

export async function authorizeRestaurantRole(req, res, restaurantId, staffRoles = []) {
  const auth = readAuth(req);
  if (!auth) {
    res.status(401).json({ success: false, message: "Authentication required." });
    return null;
  }
  if (auth.role === "admin") {
    req.auth = auth;
    return { auth, staff: null, staffRole: null };
  }
  if (auth.role === "owner") {
    if (String(auth.sub) !== String(restaurantId)) {
      res.status(403).json({ success: false, message: "You cannot access this restaurant." });
      return null;
    }
    req.auth = auth;
    return { auth, staff: null, staffRole: null };
  }
  if (auth.role !== "staff" || String(auth.restaurantId) !== String(restaurantId)) {
    res.status(403).json({ success: false, message: "You cannot access this restaurant." });
    return null;
  }

  const staff = await findActiveStaff(restaurantId, auth.sub);
  if (!staff) {
    res.status(403).json({ success: false, message: "Staff membership is not active." });
    return null;
  }
  const staffRole = normalizeStaffRole(staff.role);
  if (Number(auth.authVersion || 0) !== Number(staff.auth_version || 0)) {
    res.status(401).json({ success: false, message: "Your session has expired. Please sign in again." });
    return null;
  }
  if (auth.staffRole && auth.staffRole !== staffRole) {
    res.status(403).json({ success: false, message: "Your staff role has changed. Please sign in again." });
    return null;
  }
  if (!staffRoles.includes(staffRole)) {
    res.status(403).json({ success: false, message: "Your staff role cannot access this feature." });
    return null;
  }
  req.auth = auth;
  return { auth, staff, staffRole };
}

export async function getAssignedTables(restaurantId, staff) {
  const assignedIds = new Set(
    (Array.isArray(staff?.assigned_table_ids) ? staff.assigned_table_ids : []).map(String)
  );
  if (!assignedIds.size) return [];

  const { data: rows, error } = await db.from("tables").select("*");
  if (error) throw error;
  return (rows || []).filter((table) =>
    String(table.restaurant_id ?? table.restaurantId) === String(restaurantId) &&
    assignedIds.has(String(table.id ?? table._id))
  );
}

export function tableMatchesAssigned(tableValue, tables) {
  if (tableValue == null) return false;
  const candidate = String(tableValue);
  return tables.some((table) =>
    [table.id, table._id, table.name, table.table_number, table.tableNumber]
      .some((value) => value != null && String(value) === candidate)
  );
}
