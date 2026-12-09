const configuredBackend = import.meta.env.VITE_API_URL?.replace(/\/$/, "");
export const BACKEND = configuredBackend || (import.meta.env.DEV ? "" : "https://menunova.onrender.com");

export async function readApiJson(response) {
  const contentType = response.headers.get("content-type") || "";
  const body = await response.text();

  try {
    return JSON.parse(body);
  } catch {
    if (!contentType.toLowerCase().includes("application/json")) {
      throw new Error("The API returned a non-JSON response. Verify that the backend is running and deployed with the latest routes.");
    }
    throw new Error("The API returned invalid JSON.");
  }
}

export const APP_URL = import.meta.env.VITE_APP_URL || "http://localhost:1576";
export const LOCAL_AUTH_BYPASS = import.meta.env.DEV && import.meta.env.VITE_DEV_AUTH_BYPASS === "true";

/** Public site origin for QR links and share URLs (not the API host). */
export function getAppOrigin() {
  const configured = import.meta.env.VITE_APP_URL;
  if (typeof window !== "undefined" && window.location?.origin) {
    if (configured) return String(configured).replace(/\/$/, "");
    return window.location.origin;
  }
  return String(configured || "http://localhost:1576").replace(/\/$/, "");
}

export function publicMenuUrl(restaurantId, tableId) {
  const base = getAppOrigin();
  const id = encodeURIComponent(String(restaurantId));
  if (tableId != null && String(tableId).trim() !== "") {
    return `${base}/menu/${id}/${encodeURIComponent(String(tableId))}`;
  }
  return `${base}/menu/${id}`;
}

export function storeAuth(token) {
  if (!token) return;
  sessionStorage.setItem("authToken", token);
  localStorage.removeItem("ownerPassword");
  localStorage.removeItem("rememberedOwner");
  localStorage.removeItem("adminPassword");
  localStorage.removeItem("adminPIN");
}

export function clearAuth() {
  sessionStorage.removeItem("authToken");
  localStorage.removeItem("authToken");
  localStorage.removeItem("ownerPassword");
  localStorage.removeItem("rememberedOwner");
  localStorage.removeItem("adminPassword");
  localStorage.removeItem("adminPIN");
}

export function authHeaders(extra = {}) {
  const token = sessionStorage.getItem("authToken") || localStorage.getItem("authToken");
  const authorization = token
    ? "Bearer " + token
    : LOCAL_AUTH_BYPASS
      ? "Bearer dev-local-bypass"
      : "";
  return {
    ...extra,
    ...(authorization ? { Authorization: authorization } : {}),
  };
}

export async function hashPin(pin) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(pin)));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
