export const SESSION_EXPIRED_MESSAGE =
  "Your session is no longer valid. Please log in again.";

async function isAuthenticationRequired(response) {
  if (response.status !== 401) return false;
  try {
    const body = await response.clone().json();
    return body?.message?.trim().toLowerCase() === "authentication required.";
  } catch {
    return false;
  }
}

export function createAuthAwareFetch(fetchImpl, onUnauthorized) {
  let unauthorized = false;

  return async (...args) => {
    if (unauthorized) {
      throw new Error("Authentication has expired. Further API requests are blocked.");
    }

    const response = await fetchImpl(...args);
    if (await isAuthenticationRequired(response)) {
      unauthorized = true;
      onUnauthorized(response);
    }
    return response;
  };
}

export function createSessionExpiredHandler({
  clearAuth,
  localStorage,
  sessionStorage,
  navigate,
  restaurantId,
  isAdmin,
}) {
  let handled = false;

  return () => {
    if (handled) return;
    handled = true;
    clearAuth();

    if (isAdmin) {
      ["isAdmin", "adminEmail", "ownerLoggedIn", "currentUser"].forEach((key) => {
        localStorage.removeItem(key);
        sessionStorage.removeItem(key);
      });
      navigate("/admin-login", { replace: true });
      return;
    }

    ["ownerLoggedIn", "rememberedRestaurant", "currentUser"].forEach((key) => {
      localStorage.removeItem(key);
      sessionStorage.removeItem(key);
    });
    ["ownerRestaurantId", "ownerRestaurantName"].forEach((key) => {
      sessionStorage.removeItem(key);
    });
    sessionStorage.setItem("ownerAuthMessage", SESSION_EXPIRED_MESSAGE);
    navigate(`/owner-login/${encodeURIComponent(restaurantId)}`, { replace: true });
  };
}
