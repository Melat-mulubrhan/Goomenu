export function normalizeOrderStatus(status, mode) {
  const normalized = String(status || "pending").trim().toLowerCase().replace(/\s+/g, "_");
  if (normalized === "cooking") return "preparing";
  if (normalized === "assigned") return "accepted";
  if (mode === "self_service" && normalized === "ready") return "ready_for_collection";
  return normalized;
}

export function getWaiterOrderStatusNotification(previousStatus, currentStatus) {
  const previous = normalizeOrderStatus(previousStatus);
  const current = normalizeOrderStatus(currentStatus);
  const readyStatuses = ["ready", "ready_for_collection"];
  const terminalStatuses = ["completed", "collected", "cancelled"];
  if (
    readyStatuses.includes(current) &&
    previous !== current &&
    !terminalStatuses.includes(previous)
  ) {
    return "ready";
  }
  return null;
}
