export const MENU_REFRESH_INTERVAL_MS = 30_000;

export function startMenuPolling(
  refresh,
  intervalMs = MENU_REFRESH_INTERVAL_MS,
  documentRef = globalThis.document
) {
  let active = true;
  let inFlight = false;

  const runRefresh = async () => {
    if (!active || inFlight || documentRef?.visibilityState === "hidden") return;
    inFlight = true;
    try {
      await refresh();
    } finally {
      inFlight = false;
    }
  };

  const onVisibilityChange = () => {
    if (documentRef?.visibilityState === "visible") void runRefresh();
  };

  const intervalId = setInterval(() => void runRefresh(), intervalMs);
  documentRef?.addEventListener("visibilitychange", onVisibilityChange);

  return () => {
    active = false;
    clearInterval(intervalId);
    documentRef?.removeEventListener("visibilitychange", onVisibilityChange);
  };
}

export function getCartItems(foods, cart, snapshots) {
  const foodsById = new Map(foods.map((food) => [String(food.id ?? food._id ?? food.name ?? ""), food]));
  return Object.entries(cart)
    .filter(([, quantity]) => quantity > 0)
    .map(([id]) => foodsById.get(id) || snapshots.get(id))
    .filter(Boolean);
}
