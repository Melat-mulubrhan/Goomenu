import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { BACKEND } from "../lib/config";
import { getCartItems, startMenuPolling } from "../lib/menuPolling";
import {
  ALL_MENU_CATEGORIES,
  collectMenuCategories,
  filterMenuItemsByCategory,
  getMenuItemCategory,
} from "../lib/menuCategories";
import { normalizeCustomerReviews, summarizeReviews } from "../lib/reviewSummary";

const CURRENCY = "ETB";

const formatStatus = (status) =>
  String(status || "pending")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
const normalizeStatus = (status) => {
  const normalized = String(status || "pending").trim().toLowerCase().replace(/\s+/g, "_");
  return normalized === "cooking" ? "preparing" : normalized;
};

const getImage = (value) => (typeof value === "string" && value.trim() ? value : "");
const getFoodId = (food) => String(food?.id ?? food?._id ?? food?.name ?? "");

export default function CustomerMenu() {
  const { restaurantId, tableId: paramTableId } = useParams();
  const [searchParams] = useSearchParams();
  const tableId = paramTableId || searchParams.get("table") || searchParams.get("tableId") || null;
  const hasInvalidRestaurantId = !restaurantId || restaurantId === "undefined" || restaurantId === "null";

  const [restaurant, setRestaurant] = useState(null);
  const [tableDetails, setTableDetails] = useState(null);
  const [foods, setFoods] = useState([]);
  const [menuCategoryNames, setMenuCategoryNames] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshError, setRefreshError] = useState("");
  const menuError = hasInvalidRestaurantId
    ? "No restaurant specified. Please verify your menu link or QR code."
    : error;
  const [cart, setCart] = useState({});
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [selectedFood, setSelectedFood] = useState(null);
  const [orderSubmitting, setOrderSubmitting] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [waiterCalling, setWaiterCalling] = useState(false);
  const [waiterMessage, setWaiterMessage] = useState("");
  const [trackedOrder, setTrackedOrder] = useState(null);
  const [feedbackRating, setFeedbackRating] = useState(0);
  const [feedbackText, setFeedbackText] = useState("");
  const [feedbackSubmitting, setFeedbackSubmitting] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [customerRatingSummary, setCustomerRatingSummary] = useState(null);
  const [customerRatingError, setCustomerRatingError] = useState("");
  const [soundEnabled, setSoundEnabled] = useState(() => localStorage.getItem("menuNova_orderSound") === "true");
  const readyNotified = useRef(false);
  const orderAttempt = useRef(null);
  const refreshCustomerRatingRef = useRef(null);
  const [cartFoodSnapshots, setCartFoodSnapshots] = useState(() => new Map());

  const isSelfService = restaurant?.serviceMode === "self_service" || restaurant?.service_mode === "self_service";
  const tableLabel = tableDetails?.tableNumber ?? tableDetails?.name ?? tableId;
  const orderTable = tableDetails?.tableNumber ?? tableId;
  const restaurantName = restaurant?.name || "Restaurant Menu";
  const coverImage = getImage(restaurant?.cover_image || restaurant?.coverImage || restaurant?.cover);
  const logoImage = getImage(restaurant?.logo || restaurant?.logo_url || restaurant?.logoUrl);
  const description = restaurant?.description || restaurant?.about;
  const openingHours = restaurant?.opening_hours || restaurant?.openingHours || restaurant?.hours;

  const playReadySound = useCallback(() => {
    if (!soundEnabled) return;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      const context = new AudioContext();
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.frequency.value = 880;
      gain.gain.setValueAtTime(0.08, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.35);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start();
      oscillator.stop(context.currentTime + 0.35);
    } catch (err) {
      console.warn("Order notification sound unavailable:", err);
    }
  }, [soundEnabled]);

  useEffect(() => {
    if (hasInvalidRestaurantId) return undefined;

    let active = true;
    let inFlight = false;
    let hasLoadedMenu = false;
    const controller = new AbortController();

    const loadMenu = async () => {
      if (!active || inFlight) return;
      inFlight = true;
      if (!hasLoadedMenu) {
        setLoading(true);
        setError("");
        setRefreshError("");
      }
      try {
        const tableQuery = tableId ? `?table=${encodeURIComponent(tableId)}` : "";
        const response = await fetch(
          `${BACKEND}/api/menu/${encodeURIComponent(restaurantId)}${tableQuery}`,
          { signal: controller.signal }
        );
        const data = await response.json();
        if (!active) return;
        if (!response.ok || !data?.restaurant) {
          const message = data?.message || "Restaurant menu not found. The link may be incorrect or expired.";
          if (hasLoadedMenu) setRefreshError("Menu updates are temporarily unavailable. Showing the last loaded menu.");
          else setError(message);
          return;
        }
        const nextFoods = Array.isArray(data.foods) ? data.foods : [];
        const nextCategoryNames = Array.isArray(data.categories) ? data.categories : [];
        const nextCategories = collectMenuCategories(nextCategoryNames, nextFoods);
        setRestaurant(data.restaurant);
        setTableDetails(data.table || null);
        setFoods(nextFoods);
        setMenuCategoryNames(nextCategoryNames);
        setActiveCategory((currentCategory) =>
          currentCategory !== ALL_MENU_CATEGORIES && !nextCategories.includes(currentCategory)
            ? ALL_MENU_CATEGORIES
            : currentCategory
        );
        hasLoadedMenu = true;
        setError("");
        setRefreshError("");
      } catch (err) {
        if (!active || err.name === "AbortError") return;
        if (hasLoadedMenu) {
          setRefreshError("Menu updates are temporarily unavailable. Showing the last loaded menu.");
        } else {
          console.error("Menu load error:", err);
          setError("Cannot reach the menu server. Please check your internet connection.");
        }
      } finally {
        inFlight = false;
        if (active) setLoading(false);
      }
    };
    void loadMenu();
    const stopPolling = startMenuPolling(loadMenu);
    return () => {
      active = false;
      controller.abort();
      stopPolling();
    };
  }, [hasInvalidRestaurantId, restaurantId, tableId]);

  useEffect(() => {
    if (hasInvalidRestaurantId) return undefined;
    let active = true;
    let inFlight = false;
    const loadRatingSummary = async () => {
      if (!active || inFlight) return;
      inFlight = true;
      try {
        const response = await fetch(
          `${BACKEND}/api/reviews?restaurantId=${encodeURIComponent(restaurantId)}`
        );
        const data = await response.json();
        if (!response.ok || !Array.isArray(data)) {
          throw new Error(data?.message || "Customer ratings could not be loaded.");
        }
        if (!active) return;
        const reviews = normalizeCustomerReviews(data, restaurantId);
        setCustomerRatingSummary({
          restaurantId,
          ...summarizeReviews(reviews),
        });
        setCustomerRatingError("");
      } catch (error) {
        if (!active) return;
        console.warn("Customer rating summary unavailable:", error);
        setCustomerRatingError("Customer ratings are temporarily unavailable.");
      } finally {
        inFlight = false;
      }
    };
    refreshCustomerRatingRef.current = loadRatingSummary;
    void loadRatingSummary();
    const interval = setInterval(loadRatingSummary, 10000);
    return () => {
      active = false;
      clearInterval(interval);
      if (refreshCustomerRatingRef.current === loadRatingSummary) {
        refreshCustomerRatingRef.current = null;
      }
    };
  }, [hasInvalidRestaurantId, restaurantId]);

  useEffect(() => {
    const savedOrderId = localStorage.getItem(`active-order-${restaurantId}`);
    if (!restaurantId || !savedOrderId) return undefined;
    let active = true;
    const loadOrder = async () => {
      try {
        const response = await fetch(
          `${BACKEND}/api/order/${encodeURIComponent(restaurantId)}/${encodeURIComponent(savedOrderId)}`
        );
        const data = await response.json();
        if (!active || !response.ok || !data?.order) return;
        setTrackedOrder(data.order);
        if (normalizeStatus(data.order.status) === "ready_for_collection" && !readyNotified.current) {
          readyNotified.current = true;
          playReadySound();
        }
      } catch (err) {
        console.warn("Order status load failed:", err);
      }
    };
    loadOrder();
    const interval = setInterval(loadOrder, 5000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [playReadySound, restaurantId]);

  const categories = useMemo(() => {
    return collectMenuCategories(menuCategoryNames, foods);
  }, [foods, menuCategoryNames]);

  const selectedCategory = categories.includes(activeCategory) ||
    activeCategory === ALL_MENU_CATEGORIES
    ? activeCategory
    : ALL_MENU_CATEGORIES;

  const visibleFoods = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return filterMenuItemsByCategory(foods, selectedCategory).filter((food) => {
      const category = getMenuItemCategory(food.category);
      return !normalizedQuery ||
        [food.name, food.description, category].some((value) => String(value || "").toLowerCase().includes(normalizedQuery));
    });
  }, [foods, query, selectedCategory]);

  const groupedFoods = useMemo(
    () =>
      visibleFoods.reduce((groups, food) => {
        const itemCategory = getMenuItemCategory(food.category);
        const category = categories.find(
          (menuCategory) => menuCategory.toLowerCase() === itemCategory.toLowerCase()
        ) || itemCategory;
        if (!groups[category]) groups[category] = [];
        groups[category].push(food);
        return groups;
      }, {}),
    [categories, visibleFoods]
  );

  const recommendations = useMemo(
    () =>
      foods.filter(
        (food) =>
          food.recommended === true ||
          food.isRecommended === true ||
          food.is_recommended === true ||
          food.featured === true ||
          food.managerRecommended === true
      ),
    [foods]
  );

  const cartItems = getCartItems(foods, cart, cartFoodSnapshots);
  const unavailableCartItems = cartItems.filter(
    (item) => !foods.some((food) => getFoodId(food) === getFoodId(item))
  );
  const total = cartItems.reduce((sum, food) => sum + Number(food.price || 0) * cart[getFoodId(food)], 0);

  const add = (id, food) => {
    if (food) {
      setCartFoodSnapshots((current) => {
        if (current.has(String(id))) return current;
        const next = new Map(current);
        next.set(String(id), food);
        return next;
      });
    }
    setCart((current) => ({ ...current, [String(id)]: (current[String(id)] || 0) + 1 }));
  };
  const sub = (id) =>
    setCart((current) => {
      const next = { ...current };
      const key = String(id);
      if (next[key] > 1) next[key] -= 1;
      else delete next[key];
      return next;
    });

  const callWaiter = async () => {
    if (waiterCalling) return;
    setWaiterCalling(true);
    setWaiterMessage("");
    try {
      const response = await fetch(`${BACKEND}/api/waiter-calls/${encodeURIComponent(restaurantId)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          table: orderTable,
          message: tableLabel ? `Customer at table ${tableLabel} needs assistance.` : "Customer needs assistance.",
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || "Could not call a waiter.");
      setWaiterMessage("A waiter has been notified.");
    } catch (err) {
      setWaiterMessage(err.message);
    } finally {
      setWaiterCalling(false);
    }
  };

  const placeOrder = async () => {
    if (!cartItems.length || orderSubmitting) return;
    setOrderSubmitting(true);
    setOrderSuccess("");
    try {
      const requestSignature = JSON.stringify({
        restaurantId,
        tableId,
        paymentMethod,
        items: cartItems.map((food) => ({
          id: getFoodId(food),
          quantity: cart[getFoodId(food)],
        })),
      });
      if (!orderAttempt.current || orderAttempt.current.signature !== requestSignature) {
        orderAttempt.current = { signature: requestSignature, key: crypto.randomUUID() };
      }
      const sessionKey = `menuNova_customerSession-${restaurantId}`;
      let customerSession = sessionStorage.getItem(sessionKey);
      if (!customerSession) {
        customerSession = crypto.randomUUID();
        sessionStorage.setItem(sessionKey, customerSession);
      }
      const response = await fetch(`${BACKEND}/api/order`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": orderAttempt.current.key,
          "X-Customer-Session": customerSession,
        },
        body: JSON.stringify({
          restaurantId,
          order: {
            items: cartItems.map((food) => ({
              id: getFoodId(food),
              name: food.name,
              price: Number(food.price || 0),
              qty: cart[getFoodId(food)],
            })),
            total,
            paymentMethod,
            status: "pending",
            table: orderTable || null,
          },
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || "Could not place order.");
      orderAttempt.current = null;
      const orderItems = cartItems.map((item) => ({ ...item, qty: cart[getFoodId(item)] }));
      setCart({});
      if (data.orderId) {
        localStorage.setItem(`active-order-${restaurantId}`, data.orderId);
        const savedOrder = data.order || {};
        setTrackedOrder({
          id: data.orderId,
          status: savedOrder.status || "pending",
          table: savedOrder.table ?? orderTable ?? null,
          total: Number(savedOrder.total ?? total),
          items: savedOrder.items || orderItems,
          payment: savedOrder.payment || null,
          paymentStatus: savedOrder.paymentStatus || "pending",
        });
      }
      setOrderSuccess(
        `${paymentMethod === "cash"
          ? "Order placed. Payment is pending; pay restaurant staff in person."
          : "Order placed. Payment is pending and has not been charged. Wait for restaurant payment instructions."}` +
        `${data.orderId ? ` — #${String(data.orderId).slice(0, 6).toUpperCase()}` : ""}.`
      );
    } catch (err) {
      setOrderSuccess(`Order placement failed: ${err.message}`);
    } finally {
      setOrderSubmitting(false);
    }
  };

  const submitFeedback = async () => {
    if (!feedbackRating || feedbackSubmitting) return;
    setFeedbackSubmitting(true);
    setFeedbackMessage("");
    try {
      const response = await fetch(`${BACKEND}/api/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantId,
          rating: feedbackRating,
          message: feedbackText.trim(),
          serviceMode: isSelfService ? "self_service" : "waiter",
          orderId: trackedOrder?.id || null,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || "Could not submit feedback.");
      setFeedbackMessage("Thank you — your feedback was submitted.");
      setFeedbackText("");
      await refreshCustomerRatingRef.current?.();
    } catch (err) {
      setFeedbackMessage(err.message);
    } finally {
      setFeedbackSubmitting(false);
    }
  };

  if (loading && !hasInvalidRestaurantId) {
    return (
      <div style={S.page}>
        <div style={S.loadingCard}><div style={S.spinner} /><strong>Preparing your menu</strong><span>Just a moment…</span></div>
      </div>
    );
  }

  if (menuError) {
    return (
      <div style={S.page}>
        <div style={S.loadingCard}>
          <div style={S.errorIcon}>!</div>
          <h2 style={S.errorTitle}>Menu unavailable</h2>
          <p style={S.errorText}>{menuError}</p>
          <Link to="/" style={S.primaryButton}>Go to MenuNova Home</Link>
        </div>
      </div>
    );
  }

  return (
    <div style={S.page}>
      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        @media (max-width: 760px) {
          .customer-intro { flex-direction: column; align-items: stretch !important; }
          .customer-food-grid { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; }
          .customer-recommendation-grid { grid-template-columns: 1fr !important; }
        }
        @media (max-width: 500px) {
          .customer-food-grid { grid-template-columns: 1fr !important; }
          .customer-hero { min-height: 390px !important; }
        }
      `}</style>
      <main style={S.container}>
        <section className="customer-hero" style={{ ...S.hero, ...(coverImage ? { backgroundImage: `linear-gradient(90deg, rgba(28,19,14,.92), rgba(28,19,14,.32)), url("${coverImage}")` } : {}) }}>
          <div style={S.heroContent}>
            <div style={S.brandRow}>
              {logoImage ? <img src={logoImage} alt="" style={S.logo} /> : <div style={S.logoFallback}>{restaurantName.charAt(0).toUpperCase()}</div>}
              <span style={S.eyebrow}>DIGITAL MENU</span>
            </div>
            <h1 style={S.heroTitle}>{restaurantName}</h1>
            {description && <p style={S.heroDescription}>{description}</p>}
            <div style={S.metaRow}>
              {restaurant?.address && <span>⌖ {restaurant.address}</span>}
              {openingHours && <span>◷ {typeof openingHours === "string" ? openingHours : "Opening hours available"}</span>}
              {tableId && <span style={S.tablePill}>Table {tableLabel}</span>}
              {customerRatingSummary?.restaurantId === restaurantId ? (
                customerRatingSummary.reviewCount > 0
                  ? <span aria-label={`${customerRatingSummary.averageRating.toFixed(1)} out of 5 from ${customerRatingSummary.reviewCount} reviews`}>★ {customerRatingSummary.averageRating.toFixed(1)} · {customerRatingSummary.reviewCount} {customerRatingSummary.reviewCount === 1 ? "review" : "reviews"}</span>
                  : <span>No ratings yet</span>
              ) : (
                <span role={customerRatingError ? "status" : undefined}>
                  {customerRatingError || "Loading ratings…"}
                </span>
              )}
            </div>
          </div>
        </section>

        <section className="customer-intro" style={S.intro}>
          <div>
            <span style={S.sectionEyebrow}>{isSelfService ? "ORDER & COLLECT" : "ORDER AT YOUR TABLE"}</span>
            <h2 style={S.sectionTitle}>Choose something delicious</h2>
          </div>
          <div style={S.searchWrap}><span>⌕</span><input style={S.searchInput} aria-label="Search menu" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search the menu" /></div>
        </section>

        {refreshError && <p role="status" aria-live="polite" style={S.refreshNotice}>{refreshError}</p>}

        {tableId && <div style={S.tableNotice}><span style={S.noticeIcon}>✓</span><div style={S.tableNoticeContent}><strong>You’re ordering from Table {tableLabel}</strong><span style={S.tableNoticeText}>{isSelfService ? "We’ll let you know when your order is ready to collect." : "Your order will be delivered to your table."}</span></div></div>}

        {recommendations.length > 0 && (
          <section style={S.recommendationBox}>
            <div style={S.recommendationHeading}><span style={S.star}>✦</span><div><span style={S.sectionEyebrow}>FROM THE MANAGER</span><h2 style={S.recommendationTitle}>Recommended for you</h2></div></div>
            <div className="customer-recommendation-grid" style={S.recommendationGrid}>{recommendations.slice(0, 3).map((food) => <FoodCard key={getFoodId(food)} food={food} quantity={cart[getFoodId(food)]} add={add} sub={sub} onDetails={setSelectedFood} featured />)}</div>
          </section>
        )}

        <nav style={S.categoryNav} aria-label="Menu categories">
          {categories.map((category) => <button key={category} type="button" onClick={() => setActiveCategory(category)} style={selectedCategory === category ? S.categoryActive : S.categoryButton}>{category}</button>)}
        </nav>

        {foods.length === 0 && categories.length === 1 ? (
          <div style={S.emptyBox}><div style={S.emptyIcon}>⌁</div><h3 style={S.emptyTitle}>No menu items yet</h3><p style={S.emptyText}>This restaurant has not published any dishes yet. Please check back soon.</p></div>
        ) : visibleFoods.length === 0 ? (
          <div style={S.emptyBox}><h3 style={S.emptyTitle}>No dishes found</h3><p style={S.emptyText}>{selectedCategory === ALL_MENU_CATEGORIES ? (foods.length === 0 ? "No dishes have been added to this menu yet." : "Try another search or choose a different category.") : `There are no dishes in ${selectedCategory} yet.`}</p></div>
        ) : (
          <div>{Object.entries(groupedFoods).map(([category, categoryFoods]) => <section key={category} style={S.categorySection}><div style={S.categoryHeading}><h2 style={S.categoryHeadingTitle}>{category}</h2><span style={S.categoryHeadingCount}>{categoryFoods.length} {categoryFoods.length === 1 ? "dish" : "dishes"}</span></div><div className="customer-food-grid" style={S.foodGrid}>{categoryFoods.map((food) => <FoodCard key={getFoodId(food)} food={food} quantity={cart[getFoodId(food)]} add={add} sub={sub} onDetails={setSelectedFood} />)}</div></section>)}</div>
        )}

        {isSelfService ? (
          <div style={S.serviceBar}><span style={S.serviceIcon}>↗</span><div style={S.serviceContent}><strong>Self-service ordering</strong><span style={S.serviceDescription}>Place your order here and collect it from the counter when it’s ready.</span></div></div>
        ) : (
          <div style={S.serviceBar}><span style={S.serviceIcon}>♧</span><div style={S.serviceContent}><strong>Need a hand?</strong><span style={S.serviceDescription}>{waiterMessage || "Our team is happy to help."}</span></div><button style={S.outlineButton} type="button" disabled={waiterCalling} onClick={callWaiter}>{waiterCalling ? "Calling…" : "Call waiter"}</button></div>
        )}

        {trackedOrder && <OrderStatus order={trackedOrder} tableId={tableLabel} soundEnabled={soundEnabled} setSoundEnabled={setSoundEnabled} isSelfService={isSelfService} />}
        {orderSuccess && <div style={{ ...S.successAlert, ...(orderSuccess.startsWith("Order placement failed") ? S.failureAlert : {}) }}><span>{orderSuccess}</span><button type="button" onClick={() => setOrderSuccess("")} style={S.dismiss}>×</button></div>}
        <section style={{ ...S.serviceBar, display: "block", marginTop: 24 }}>
          <strong>How was your experience?</strong>
          <div style={{ display: "flex", gap: 6, margin: "12px 0" }} aria-label="Rate your experience">
            {[1, 2, 3, 4, 5].map((star) => <button key={star} type="button" onClick={() => setFeedbackRating(star)} aria-label={`${star} star${star > 1 ? "s" : ""}`} style={{ ...S.outlineButton, padding: "6px 10px", color: star <= feedbackRating ? "#B7791F" : "#806B5C" }}>★</button>)}
          </div>
          <textarea value={feedbackText} onChange={(event) => setFeedbackText(event.target.value)} maxLength={1000} placeholder="Optional feedback" style={{ ...S.searchInput, minHeight: 72, width: "100%", resize: "vertical" }} />
          <button type="button" disabled={!feedbackRating || feedbackSubmitting} onClick={submitFeedback} style={{ ...S.primaryButton, marginTop: 10 }}>{feedbackSubmitting ? "Submitting…" : "Submit feedback"}</button>
          {feedbackMessage && <span style={{ ...S.serviceDescription, display: "block", marginTop: 8 }}>{feedbackMessage}</span>}
        </section>
      </main>

      {cartItems.length > 0 && <div style={S.cartBar}>{unavailableCartItems.length > 0 && <div role="status" style={S.cartNotice}>A dish in your cart is no longer on the menu. Remove it before placing your order. <button type="button" onClick={() => setCart((current) => { const next = { ...current }; unavailableCartItems.forEach((food) => delete next[getFoodId(food)]); return next; })} style={S.removeUnavailableButton}>Remove unavailable dishes</button></div>}<div style={S.cartSummary}><strong>{cartItems.reduce((sum, food) => sum + cart[getFoodId(food)], 0)} items</strong><span style={S.cartTotal}>{CURRENCY} {total.toFixed(2)}</span></div><label style={{ display: "grid", gap: 5, marginBottom: 8, fontSize: 12, fontWeight: 700 }}>Payment method<select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)} style={S.paymentSelect}><option value="cash">Cash at restaurant</option><option value="chapa">Chapa (not yet configured)</option><option value="cbe">CBE transfer (staff verification required)</option><option value="telebirr">Telebirr (staff verification required)</option><option value="bank_transfer">Bank transfer (staff verification required)</option></select></label>{paymentMethod !== "cash" && <div role="note" style={S.paymentNotice}>No online charge or payment verification is currently configured. This order will remain unpaid until restaurant staff verify payment.</div>}<button type="button" disabled={orderSubmitting || unavailableCartItems.length > 0} onClick={placeOrder} style={S.primaryButton}>{orderSubmitting ? "Placing order…" : "Place order →"}</button></div>}
      {selectedFood && <FoodDetails food={selectedFood} quantity={cart[getFoodId(selectedFood)]} add={add} sub={sub} close={() => setSelectedFood(null)} />}
    </div>
  );
}

function FoodCard({ food, quantity, add, sub, onDetails, featured = false }) {
  const id = getFoodId(food);
  const image = getImage(food.image || food.image_url || food.photo || food.photo_url || food.imageUrl);
  return (
    <article style={{ ...S.foodCard, ...(featured ? S.featuredCard : {}) }}>
      <button type="button" onClick={() => onDetails(food)} style={S.imageButton} aria-label={`View ${food.name} details`}>
        {image ? <img src={image} alt={food.name} style={S.foodImage} /> : <div style={S.imagePlaceholder}><span>✦</span></div>}
        {featured && <span style={S.recommendedTag}>Recommended</span>}
      </button>
      <div style={S.foodBody}><button type="button" onClick={() => onDetails(food)} style={S.foodName}>{food.name}</button>{food.description && <p style={S.foodDescription}>{food.description}</p>}<div style={S.foodFooter}><strong style={S.foodPrice}>{CURRENCY} {Number(food.price || 0).toFixed(2)}</strong>{quantity ? <div style={S.quantityControl}><button style={S.quantityButton} type="button" onClick={() => sub(id)}>-</button><b style={S.quantityValue}>{quantity}</b><button style={S.quantityButton} type="button" onClick={() => add(id, food)}>+</button></div> : <button type="button" onClick={() => add(id, food)} style={S.addButton}>Add</button>}</div></div>
    </article>
  );
}

function FoodDetails({ food, quantity, add, sub, close }) {
  const id = getFoodId(food);
  const image = getImage(food.image || food.image_url || food.photo || food.photo_url || food.imageUrl);
  return <div style={S.modalBackdrop} role="presentation" onClick={close}><div style={S.modal} role="dialog" aria-modal="true" onClick={(event) => event.stopPropagation()}>{image && <img src={image} alt={food.name} style={S.modalImage} />}<button type="button" onClick={close} style={S.closeButton} aria-label="Close details">×</button><div style={S.modalContent}><span style={S.sectionEyebrow}>{food.category || "MENU"}</span><h2 style={S.modalTitle}>{food.name}</h2>{food.description && <p style={S.modalDescription}>{food.description}</p>}<div style={S.modalFooter}><strong style={S.foodPrice}>{CURRENCY} {Number(food.price || 0).toFixed(2)}</strong>{quantity ? <div style={S.quantityControl}><button style={S.quantityButton} type="button" onClick={() => sub(id)}>-</button><b style={S.quantityValue}>{quantity}</b><button style={S.quantityButton} type="button" onClick={() => add(id, food)}>+</button></div> : <button type="button" onClick={() => add(id, food)} style={S.addButton}>Add to order</button>}</div></div></div></div>;
}

function OrderStatus({ order, tableId, soundEnabled, setSoundEnabled, isSelfService }) {
  const status = normalizeStatus(order.status);
  const paymentStatus = order.payment?.status || order.paymentStatus || "pending";
  return <section style={S.orderStatusCard}><div style={S.orderHeader}><div><span style={S.sectionEyebrow}>YOUR ORDER</span><h2 style={S.orderNumber}>#{String(order.id).slice(0, 6).toUpperCase()}</h2></div><label style={S.soundToggle}><input type="checkbox" checked={soundEnabled} onChange={(event) => { setSoundEnabled(event.target.checked); localStorage.setItem("menuNova_orderSound", String(event.target.checked)); }} /> Sound</label></div><div style={S.statusLine}><span style={S.statusDot} />Order: {formatStatus(status)}</div><div style={S.statusLine}>Payment: {formatStatus(paymentStatus)}{order.payment?.method ? ` · ${formatStatus(order.payment.method)}` : ""}</div>{Array.isArray(order.items) && <div style={S.orderItems}>{order.items.map((item) => <div key={item.id || item.name} style={S.orderItem}><span>{item.name} × {item.qty || 1}</span><span>{CURRENCY} {(Number(item.price || 0) * Number(item.qty || 1)).toFixed(2)}</span></div>)}</div>}{isSelfService && status === "ready_for_collection" && <div style={S.readyNotice}><strong>Your food is ready!</strong><span>Please come to the collection counter and take your order.</span><span>Table {order.table || tableId || "—"}</span></div>}{isSelfService && status === "collected" && <div style={S.collectedNotice}>Order collected. Thank you for visiting!</div>}</section>;
}

const S = {
  page: { minHeight: "100vh", background: "#F7F4EF", color: "#241A14", fontFamily: "Inter, system-ui, sans-serif", padding: "0 16px 110px" },
  container: { width: "100%", maxWidth: 1120, margin: "0 auto" },
  hero: { minHeight: 330, margin: "0 -16px", padding: "42px max(24px, calc((100% - 1088px) / 2)) 36px", display: "flex", alignItems: "flex-end", backgroundColor: "#432D20", backgroundSize: "cover", backgroundPosition: "center", color: "#FFFDF9" },
  heroContent: { width: "100%", maxWidth: 780 },
  brandRow: { display: "flex", alignItems: "center", gap: 12, marginBottom: 22 },
  logo: { width: 52, height: 52, borderRadius: 16, objectFit: "cover", border: "2px solid rgba(255,255,255,.55)" },
  logoFallback: { width: 52, height: 52, borderRadius: 16, display: "grid", placeItems: "center", background: "#B77A4B", color: "#FFFDF9", fontFamily: "Georgia, serif", fontSize: 26, fontWeight: 700 },
  eyebrow: { color: "#DAB18B", fontSize: 11, letterSpacing: ".15em", fontWeight: 800 },
  heroTitle: { margin: 0, fontFamily: "Georgia, serif", fontSize: "clamp(34px, 6vw, 64px)", lineHeight: 1.02, letterSpacing: "-.035em" },
  heroDescription: { maxWidth: 650, margin: "16px 0 0", color: "#F1E8DE", fontSize: 16, lineHeight: 1.6 },
  metaRow: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, marginTop: 22, color: "#E8D8C8", fontSize: 13 },
  tablePill: { background: "#FFFDF9", color: "#432D20", padding: "7px 12px", borderRadius: 30, fontWeight: 800 },
  intro: { display: "flex", justifyContent: "space-between", alignItems: "end", gap: 20, padding: "42px 0 22px" },
  sectionEyebrow: { display: "block", color: "#A16038", fontSize: 10, letterSpacing: ".16em", fontWeight: 800 },
  sectionTitle: { margin: "7px 0 0", fontFamily: "Georgia, serif", fontSize: "clamp(26px, 4vw, 38px)", letterSpacing: "-.03em" },
  searchWrap: { display: "flex", alignItems: "center", gap: 8, maxWidth: 280, width: "100%", padding: "11px 14px", background: "#FFFDF9", border: "1px solid #E5DCD2", borderRadius: 12, color: "#8E7867" },
  searchInput: { border: 0, outline: 0, background: "transparent", width: "100%", color: "#241A14", fontSize: 14 },
  tableNotice: { display: "flex", alignItems: "center", gap: 12, marginBottom: 24, padding: "13px 16px", background: "#EFE5D8", border: "1px solid #E0CBB7", borderRadius: 14, color: "#4A3324" },
  noticeIcon: { display: "grid", placeItems: "center", width: 28, height: 28, borderRadius: "50%", background: "#8C5A39", color: "#FFF", fontWeight: 800 },
  tableNoticeContent: { display: "flex", flexDirection: "column", gap: 2, fontSize: 13 },
  tableNoticeText: { color: "#735947" },
  recommendationBox: { marginBottom: 36, padding: 22, background: "#33231B", borderRadius: 22, color: "#FFFDF9", boxShadow: "0 14px 30px rgba(62,40,26,.14)" },
  recommendationHeading: { display: "flex", alignItems: "center", gap: 12, marginBottom: 18 },
  star: { display: "grid", placeItems: "center", width: 40, height: 40, borderRadius: 13, background: "#B77A4B", color: "#FFF7EE", fontSize: 22 },
  recommendationTitle: { margin: "5px 0 0", fontFamily: "Georgia, serif", fontSize: 25 },
  recommendationGrid: { display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 14 },
  categoryNav: { display: "flex", gap: 8, overflowX: "auto", padding: "4px 0 20px", scrollbarWidth: "none" },
  categoryButton: { flexShrink: 0, padding: "10px 16px", border: "1px solid #E0D5CA", borderRadius: 30, background: "#FFFDF9", color: "#745E4D", cursor: "pointer", fontWeight: 700 },
  categoryActive: { flexShrink: 0, padding: "10px 18px", border: "1px solid #432D20", borderRadius: 30, background: "#432D20", color: "#FFFDF9", cursor: "pointer", fontWeight: 700 },
  categorySection: { marginBottom: 34 },
  categoryHeading: { display: "flex", alignItems: "baseline", gap: 10, marginBottom: 14 },
  categoryHeadingTitle: { margin: 0, fontFamily: "Georgia, serif", fontSize: 27 },
  categoryHeadingCount: { color: "#967E6C", fontSize: 12 },
  foodGrid: { display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 18 },
  foodCard: { overflow: "hidden", background: "#FFFDF9", border: "1px solid #E8DED3", borderRadius: 17, boxShadow: "0 7px 20px rgba(67,45,32,.06)" },
  featuredCard: { background: "#FFF8F0", borderColor: "#A86F48" },
  imageButton: { position: "relative", display: "block", width: "100%", padding: 0, border: 0, background: "#E9DED2", cursor: "pointer" },
  foodImage: { display: "block", width: "100%", height: 190, objectFit: "cover" },
  imagePlaceholder: { display: "grid", placeItems: "center", height: 190, color: "#A77855", fontSize: 38, background: "linear-gradient(135deg,#F0E3D5,#DCC3AC)" },
  recommendedTag: { position: "absolute", left: 12, bottom: 12, padding: "6px 9px", borderRadius: 20, background: "#FFFDF9", color: "#764526", fontSize: 11, fontWeight: 800 },
  foodBody: { padding: 15 },
  foodName: { display: "block", padding: 0, border: 0, background: "transparent", color: "#241A14", textAlign: "left", fontFamily: "Georgia, serif", fontSize: 20, fontWeight: 700, cursor: "pointer" },
  foodDescription: { minHeight: 39, margin: "8px 0 14px", color: "#806B5C", fontSize: 13, lineHeight: 1.5 },
  foodFooter: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 },
  foodPrice: { color: "#8C542F", fontSize: 15 },
  addButton: { padding: "9px 14px", border: 0, borderRadius: 9, background: "#432D20", color: "#FFFDF9", cursor: "pointer", fontWeight: 800, fontSize: 12 },
  quantityControl: { display: "flex", alignItems: "center", gap: 10 },
  quantityButton: { width: 28, height: 28, border: "1px solid #D7C6B7", borderRadius: 8, background: "#F7F0E8", color: "#432D20", cursor: "pointer", fontSize: 17 },
  quantityValue: { minWidth: 14, textAlign: "center" },
  serviceBar: { display: "flex", alignItems: "center", gap: 12, margin: "10px 0 20px", padding: 16, background: "#EFE5D8", border: "1px solid #E0CBB7", borderRadius: 15, color: "#4A3324" },
  serviceContent: { display: "flex", flexDirection: "column", flex: 1, gap: 3, fontSize: 13 },
  serviceDescription: { color: "#745E4D" },
  serviceIcon: { display: "grid", placeItems: "center", width: 34, height: 34, borderRadius: 10, background: "#DCC1A8", color: "#5B3824", fontSize: 18 },
  outlineButton: { padding: "9px 13px", border: "1px solid #8C5A39", borderRadius: 9, background: "transparent", color: "#704326", cursor: "pointer", fontWeight: 800, whiteSpace: "nowrap" },
  orderStatusCard: { marginTop: 18, padding: 20, background: "#FFFDF9", border: "1px solid #D8C4B3", borderRadius: 18, boxShadow: "0 8px 22px rgba(67,45,32,.06)" },
  orderHeader: { display: "flex", justifyContent: "space-between", alignItems: "center" },
  orderNumber: { margin: "5px 0 0", fontFamily: "Georgia, serif", fontSize: 24 },
  soundToggle: { display: "flex", alignItems: "center", gap: 5, color: "#806B5C", fontSize: 12 },
  statusLine: { display: "flex", alignItems: "center", gap: 8, marginTop: 14, color: "#8C542F", fontWeight: 800 },
  statusDot: { width: 9, height: 9, borderRadius: "50%", background: "#B77A4B" },
  orderItems: { marginTop: 14, paddingTop: 10, borderTop: "1px solid #E9DED2" },
  orderItem: { display: "flex", justifyContent: "space-between", gap: 12, padding: "5px 0", color: "#5B493D", fontSize: 13 },
  readyNotice: { display: "flex", flexDirection: "column", gap: 5, marginTop: 14, padding: 14, background: "#F1E2D2", border: "1px solid #C59169", borderRadius: 12, color: "#57331F", lineHeight: 1.4 },
  collectedNotice: { marginTop: 12, color: "#477A58", fontWeight: 700 },
  cartBar: { position: "fixed", zIndex: 5, bottom: 18, left: "50%", transform: "translateX(-50%)", display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 22, width: "min(680px, calc(100% - 28px))", padding: "12px 14px 12px 18px", background: "#241A14", border: "1px solid #5E4434", borderRadius: 16, color: "#FFFDF9", boxShadow: "0 14px 35px rgba(36,26,20,.3)" },
  cartNotice: { width: "100%", color: "#FDE68A", fontSize: 13 },
  paymentSelect: { width: "100%", padding: "8px 10px", border: "1px solid #5E4434", borderRadius: 8, background: "#33231B", color: "#FFFDF9", font: "inherit" },
  paymentNotice: { width: "100%", marginBottom: 8, color: "#FDE68A", fontSize: 12, lineHeight: 1.4 },
  removeUnavailableButton: { marginLeft: 8, border: 0, background: "transparent", color: "#FFFDF9", textDecoration: "underline", cursor: "pointer" },
  refreshNotice: { margin: "0 0 18px", color: "#8A5A24", fontSize: 14 },
  cartSummary: { display: "flex", flexDirection: "column", gap: 3, fontSize: 12 },
  cartTotal: { color: "#E6B98E", fontWeight: 800, fontSize: 14 },
  primaryButton: { display: "inline-block", padding: "12px 18px", border: 0, borderRadius: 10, background: "#B77A4B", color: "#FFFDF9", fontWeight: 800, cursor: "pointer", textDecoration: "none" },
  successAlert: { display: "flex", justifyContent: "space-between", gap: 12, marginTop: 16, padding: 14, background: "#E4F1E5", border: "1px solid #B8D5BA", borderRadius: 12, color: "#315B36", fontSize: 14 },
  failureAlert: { background: "#F8E7E2", borderColor: "#E0B8AD", color: "#7A3427" },
  dismiss: { border: 0, background: "transparent", color: "inherit", cursor: "pointer", fontSize: 20 },
  emptyBox: { padding: "55px 20px", textAlign: "center", background: "#FFFDF9", border: "1px dashed #D7C6B7", borderRadius: 17 },
  emptyTitle: { margin: "8px 0", fontFamily: "Georgia, serif", fontSize: 24 },
  emptyText: { margin: 0, color: "#806B5C" },
  emptyIcon: { color: "#B77A4B", fontSize: 32 },
  loadingCard: { display: "flex", flexDirection: "column", alignItems: "center", gap: 10, width: "min(410px,100%)", margin: "15vh auto", padding: 38, background: "#FFFDF9", border: "1px solid #E8DED3", borderRadius: 20, color: "#5B493D" },
  spinner: { width: 32, height: 32, border: "3px solid #E8DED3", borderTopColor: "#8C5A39", borderRadius: "50%", animation: "spin .8s linear infinite" },
  errorIcon: { display: "grid", placeItems: "center", width: 44, height: 44, borderRadius: "50%", background: "#F1E2D2", color: "#8C542F", fontSize: 25, fontWeight: 800 },
  errorTitle: { margin: 0, fontFamily: "Georgia, serif", fontSize: 26 },
  errorText: { margin: 0, color: "#806B5C", textAlign: "center", lineHeight: 1.5 },
  modalBackdrop: { position: "fixed", zIndex: 10, inset: 0, display: "grid", placeItems: "center", padding: 18, background: "rgba(36,26,20,.68)" },
  modal: { position: "relative", overflow: "hidden", width: "min(500px,100%)", maxHeight: "90vh", overflowY: "auto", background: "#FFFDF9", borderRadius: 20 },
  modalImage: { display: "block", width: "100%", height: 260, objectFit: "cover" },
  closeButton: { position: "absolute", top: 12, right: 12, width: 34, height: 34, border: 0, borderRadius: "50%", background: "rgba(36,26,20,.72)", color: "#FFF", cursor: "pointer", fontSize: 23 },
  modalContent: { padding: 24 },
  modalTitle: { margin: "7px 0 10px", fontFamily: "Georgia, serif", fontSize: 32 },
  modalDescription: { margin: 0, color: "#806B5C", lineHeight: 1.6 },
  modalFooter: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 14, marginTop: 24 },
};
