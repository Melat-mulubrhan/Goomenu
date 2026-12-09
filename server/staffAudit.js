import { db } from "./db.js";

export async function recordStaffAction({
  restaurantId,
  actorId,
  actorRole,
  action,
  targetId = null,
  details = {},
  ip = null,
}) {
  const { error } = await db.from("staff_audit_logs").insert({
    restaurant_id: String(restaurantId),
    actor_id: String(actorId),
    actor_role: String(actorRole),
    action: String(action),
    target_id: targetId == null ? null : String(targetId),
    details,
    ip,
    created_at: new Date().toISOString(),
  });
  if (error) throw error;
}
