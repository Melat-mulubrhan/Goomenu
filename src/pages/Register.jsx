 import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { BACKEND, storeAuth } from "../lib/config";

export default function Register() {
  const [form, setForm] = useState({
    name: "",
    owner: "",
    phone: "",
    address: "",
    email: "",
    password: "",
    isPremium: false,
    serviceMode: "waiter",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [success, setSuccess] = useState(false);

  const navigate = useNavigate();

  useEffect(() => {
    const link = document.createElement("link");
    link.href =
      "https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,700&family=Inter:wght@400;500;600;700&display=swap";
    link.rel = "stylesheet";
    document.head.appendChild(link);
    return () => document.head.removeChild(link);
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (isSubmitting) return;
    setFormError("");

    if (!form.name.trim()) {
      setFormError("Restaurant name is required.");
      return;
    }
    if (!form.owner.trim()) {
      setFormError("Owner name is required.");
      return;
    }
    if (!form.email.trim()) {
      setFormError("Email is required (used for login).");
      return;
    }
    if (!form.password || form.password.length < 6) {
      setFormError("Please set a password (minimum 6 characters).");
      return;
    }

    setIsSubmitting(true);

    try {
      // ===== 1. SAVE TO BACKEND =====
      const response = await fetch(`${BACKEND}/api/restaurants`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name.trim(),
          owner: form.owner.trim(),
          email: form.email.trim().toLowerCase(),
          phone: form.phone.trim(),
          address: form.address.trim(),
          password: form.password,
          serviceMode: form.serviceMode,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        setFormError(data.message || "Registration failed. Please try again.");
        setIsSubmitting(false);
        return;
      }

      const restaurantId = data.restaurant.id;
      console.log("✅ Restaurant registered on backend:", restaurantId);

      // ===== 2. ALSO SAVE TO LOCALSTORAGE =====
      // (Admin dashboard still uses localStorage to find restaurants)
      const existingRestaurants = JSON.parse(localStorage.getItem("restaurants") || "[]");
      const restaurantForLocal = {
        id: restaurantId,
        name: form.name.trim(),
        owner: form.owner.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
        address: form.address.trim(),
        isPremium: Boolean(data.restaurant.is_premium),
        serviceMode: form.serviceMode,
        registeredAt: new Date().toISOString(),
      };
      const filteredLocal = existingRestaurants.filter(
        (r) => String(r.id) !== String(restaurantId)
      );
      localStorage.setItem(
        "restaurants",
        JSON.stringify([...filteredLocal, restaurantForLocal])
      );
      console.log("✅ Also saved to localStorage for admin dashboard");

      // ===== 3. INITIALIZE EMPTY DATA FOR THIS RESTAURANT =====
      const emptyKeys = [
        `menu-${restaurantId}`,
        `orders-${restaurantId}`,
        `team-${restaurantId}`,
        `tables-${restaurantId}`,
        `kitchen-${restaurantId}`,
        `inventory-${restaurantId}`,
        `campaigns-${restaurantId}`,
        `reviews-${restaurantId}`,
        `recommendations-${restaurantId}`,
        `waiter-calls-${restaurantId}`,
        `waiter-notifications-${restaurantId}`,
      ];
      emptyKeys.forEach((key) => localStorage.setItem(key, "[]"));

      // ===== 4. REMEMBER USER =====
      localStorage.removeItem("isAdmin");
      sessionStorage.removeItem("isAdmin");
      localStorage.setItem("ownerLoggedIn", "true");
      storeAuth(data.token);
      localStorage.removeItem("ownerPassword");
      localStorage.setItem(
        "rememberedRestaurant",
        JSON.stringify({ id: restaurantId, name: form.name.trim() })
      );
      localStorage.setItem(
        "currentUser",
        JSON.stringify({
          id: restaurantId,
          name: form.owner || form.name,
          email: form.email,
          role: "owner",
          restaurantId,
          restaurantName: form.name,
        })
      );

      setSuccess(true);
      setIsSubmitting(false);
    } catch (err) {
      console.error("Registration error:", err);
      setFormError("Cannot connect to server. Please try again.");
      setIsSubmitting(false);
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.bgImage}></div>
      <div style={styles.grain}></div>
      <div style={styles.overlay}></div>
      <div style={styles.glow}></div>

      <div style={{ ...styles.card, animation: "nova-rise 0.7s cubic-bezier(0.16,1,0.3,1)" }}>
        {success ? (
          <div style={styles.successState}>
            <p style={styles.successMessage}>
              Congratulations! Your restaurant has been registered successfully.
            </p>
          </div>
        ) : (
          <>
            <div style={styles.sealWrap}>
              <div style={styles.seal}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                  <path d="M12 2l2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 14.4l-4.8 2.5.9-5.4-3.9-3.8 5.4-.8L12 2z" fill="#0B0B0D" />
                </svg>
              </div>
            </div>
            <p style={styles.eyebrow}>MENU NOVA · NEW LOCATION</p>
            <h1 style={styles.title}>Register Restaurant</h1>
            <p style={styles.sub}>Set up your digital menu in a couple of minutes.</p>

            <form onSubmit={handleSubmit}>
              <div style={styles.inputWrap}>
                <input
                  style={styles.input}
                  placeholder="Restaurant Name *"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
                <div style={styles.inputLine}></div>
              </div>

              <div style={{ margin: "18px 0", textAlign: "left" }}>
                <label style={{ ...styles.passwordLabel, display: "block", marginBottom: 8 }}>
                  Restaurant Service Mode
                </label>
                <select
                  style={{ ...styles.input, width: "100%", cursor: "pointer" }}
                  value={form.serviceMode}
                  onChange={(e) => setForm({ ...form, serviceMode: e.target.value })}
                >
                  <option value="waiter">Restaurant with Waiters</option>
                  <option value="self_service">Self-Service / Waiterless</option>
                </select>
                <p style={{ ...styles.sub, fontSize: 12, marginTop: 6 }}>
                  You can change this later in your dashboard settings.
                </p>
              </div>

              <div style={styles.inputWrap}>
                <input
                  style={styles.input}
                  placeholder="Owner Name *"
                  value={form.owner}
                  onChange={(e) => setForm({ ...form, owner: e.target.value })}
                />
                <div style={styles.inputLine}></div>
              </div>

              <div style={styles.inputWrap}>
                <input
                  style={styles.input}
                  placeholder="Phone Number"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
                <div style={styles.inputLine}></div>
              </div>

              <div style={styles.inputWrap}>
                <input
                  style={styles.input}
                  placeholder="Email (required for login) *"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
                <div style={styles.inputLine}></div>
              </div>

              <div style={styles.inputWrap}>
                <input
                  style={styles.input}
                  placeholder="Address"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                />
                <div style={styles.inputLine}></div>
              </div>

              <div style={styles.passwordWrap}>
                <label style={styles.passwordLabel}>🔑 Owner Password *</label>
                <div style={styles.passwordInputWrapper}>
                  <input
                    style={styles.passwordInput}
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter password (min 4 characters)"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    style={styles.eyeBtn}
                  >
                    {showPassword ? "👁️" : "👁️‍🗨️"}
                  </button>
                </div>
                <p style={styles.passwordHint}>Use this password to access your owner dashboard.</p>
              </div>

              <label style={styles.planCard(form.isPremium)}>
                <div style={styles.planHeader}>
                  <span
                    style={{
                      ...styles.customCheckbox,
                      ...(form.isPremium ? styles.customCheckboxChecked : {}),
                    }}
                  >
                    {form.isPremium && (
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
                        <path d="M5 13l4 4L19 7" stroke="#191410" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    )}
                  </span>
                  <span style={styles.planTitle}>Premium Plan</span>
                  <span style={styles.planBadge}>RECOMMENDED</span>
                  <input
                    type="checkbox"
                    checked={form.isPremium}
                    onChange={(e) => setForm({ ...form, isPremium: e.target.checked })}
                    style={{ display: "none" }}
                  />
                </div>
                <p style={styles.premiumInfo}>
                  Revenue dashboard, order tracking, busy-time analytics, priority support.
                </p>
              </label>

              {formError && <p style={styles.formError}>{formError}</p>}

              <button style={styles.btn} type="submit" disabled={isSubmitting}>
                {isSubmitting ? <span style={styles.spinner}></span> : "Register Restaurant"}
              </button>
            </form>

            <p style={styles.back} onClick={() => navigate("/")}>
              ← Back to Home
            </p>
          </>
        )}
      </div>

      <style>{`
        @keyframes nova-rise {
          from { opacity: 0; transform: translateY(24px) scale(0.97); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes nova-pulse {
          0%, 100% { box-shadow: 0 0 0 0 rgba(212,175,122,0.5); }
          50% { box-shadow: 0 0 0 10px rgba(212,175,122,0); }
        }
        @keyframes nova-spin {
          to { transform: rotate(360deg); }
        }
        @keyframes nova-drift {
          0% { transform: translate(0,0); }
          50% { transform: translate(-2%, 2%); }
          100% { transform: translate(0,0); }
        }
        input::placeholder { color: #9a9284; }
        input:focus + div { transform: scaleX(1); }
        button:hover:not(:disabled) { filter: brightness(1.03); }
      `}</style>
    </div>
  );
}

const ember = "#FF7A18";
const gold = "#D4AF7A";
const ink = "#0B0B0D";
const cream = "#F5F1EA";

const styles = {
  container: {
    minHeight: "100vh",
    width: "100vw",
    position: "relative",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontFamily: "'Inter', Arial, sans-serif",
    backgroundColor: ink,
    overflow: "hidden",
    padding: "40px 0",
  },
  bgImage: {
    position: "absolute",
    inset: 0,
    width: "100%",
    height: "100%",
    backgroundImage: "url('/digital-menu.jpg')",
    backgroundSize: "cover",
    backgroundPosition: "center",
    backgroundRepeat: "no-repeat",
    filter: "saturate(0.7) brightness(0.5)",
    animation: "nova-drift 18s ease-in-out infinite",
    zIndex: 0,
  },
  grain: {
    position: "absolute",
    inset: 0,
    zIndex: 1,
    opacity: 0.05,
    backgroundImage:
      "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
    mixBlendMode: "overlay",
  },
  overlay: {
    position: "absolute",
    inset: 0,
    background: "rgba(11,11,13,0.6)",
    zIndex: 1,
  },
  glow: {
    position: "absolute",
    top: "30%",
    left: "50%",
    width: "500px",
    height: "500px",
    transform: "translate(-50%,-50%)",
    background: "radial-gradient(circle, rgba(255,122,24,0.16) 0%, rgba(255,122,24,0) 70%)",
    zIndex: 1,
    pointerEvents: "none",
  },
  card: {
    position: "relative",
    zIndex: 2,
    maxWidth: "460px",
    width: "100%",
    background: "rgba(20,18,16,0.55)",
    backdropFilter: "blur(20px) saturate(140%)",
    WebkitBackdropFilter: "blur(20px) saturate(140%)",
    border: "1px solid rgba(255,255,255,0.08)",
    borderRadius: "28px",
    padding: "44px 40px 34px",
    boxShadow: "0 40px 90px rgba(0,0,0,0.65), inset 0 1px 0 rgba(255,255,255,0.06)",
  },
  sealWrap: {
    display: "flex",
    justifyContent: "center",
    marginBottom: "18px",
  },
  seal: {
    width: "48px",
    height: "48px",
    borderRadius: "50%",
    background: `linear-gradient(145deg, ${gold}, #B8894F)`,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    boxShadow: "0 8px 24px rgba(212,175,122,0.35)",
    animation: "nova-pulse 2.4s ease-in-out infinite",
  },
  eyebrow: {
    fontSize: "11px",
    fontWeight: 600,
    letterSpacing: "2.5px",
    color: gold,
    marginBottom: "8px",
    textAlign: "center",
  },
  title: {
    fontFamily: "'Fraunces', serif",
    fontSize: "2rem",
    fontWeight: 600,
    color: cream,
    textAlign: "center",
    marginBottom: "8px",
    letterSpacing: "-0.4px",
  },
  sub: {
    fontSize: "0.95rem",
    color: "#B7ADA0",
    textAlign: "center",
    marginBottom: "26px",
    lineHeight: 1.5,
  },
  inputWrap: {
    position: "relative",
    marginBottom: "15px",
  },
  input: {
    width: "100%",
    padding: "14px 16px",
    borderRadius: "12px",
    border: "1px solid rgba(255,255,255,0.1)",
    fontSize: "15.5px",
    outline: "none",
    boxSizing: "border-box",
    background: "rgba(255,255,255,0.04)",
    color: cream,
    fontFamily: "'Inter', sans-serif",
    transition: "border-color 0.25s ease, background 0.25s ease",
  },
  inputLine: {
    position: "absolute",
    bottom: 0,
    left: "16px",
    right: "16px",
    height: "2px",
    background: `linear-gradient(90deg, ${ember}, ${gold})`,
    transform: "scaleX(0)",
    transformOrigin: "center",
    transition: "transform 0.3s ease",
    borderRadius: "2px",
  },
  passwordWrap: {
    marginBottom: "18px",
    width: "100%",
  },
  passwordLabel: {
    display: "block",
    fontSize: "13px",
    fontWeight: 600,
    color: "#A79E90",
    marginBottom: "6px",
  },
  passwordInputWrapper: {
    position: "relative",
    width: "100%",
  },
  passwordInput: {
    width: "100%",
    padding: "14px 50px 14px 16px",
    borderRadius: "12px",
    border: "1px solid rgba(255,255,255,0.1)",
    fontSize: "15.5px",
    outline: "none",
    boxSizing: "border-box",
    background: "rgba(255,255,255,0.04)",
    color: cream,
    fontFamily: "'Inter', sans-serif",
    transition: "border-color 0.25s ease, background 0.25s ease",
  },
  passwordHint: {
    fontSize: "11px",
    color: "#64748B",
    marginTop: "6px",
    marginBottom: 0,
  },
  eyeBtn: {
    position: "absolute",
    right: "12px",
    top: "50%",
    transform: "translateY(-50%)",
    background: "none",
    border: "none",
    fontSize: "20px",
    cursor: "pointer",
    opacity: 0.6,
    padding: "4px",
    color: "#A79E90",
    transition: "opacity 0.2s ease",
  },
  planCard: (active) => ({
    display: "block",
    marginBottom: "20px",
    padding: "16px 18px",
    background: active ? "rgba(212,175,122,0.08)" : "rgba(255,255,255,0.03)",
    borderRadius: "14px",
    border: active ? "1px solid rgba(212,175,122,0.35)" : "1px solid rgba(255,255,255,0.06)",
    cursor: "pointer",
    transition: "background 0.2s ease, border-color 0.2s ease",
  }),
  planHeader: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
  },
  customCheckbox: {
    width: "19px",
    height: "19px",
    borderRadius: "6px",
    border: "1.5px solid rgba(255,255,255,0.25)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    transition: "background 0.15s ease, border-color 0.15s ease",
  },
  customCheckboxChecked: {
    background: gold,
    border: `1.5px solid ${gold}`,
  },
  planTitle: {
    color: cream,
    fontSize: "15.5px",
    fontWeight: 600,
  },
  planBadge: {
    marginLeft: "auto",
    fontSize: "9.5px",
    fontWeight: 700,
    letterSpacing: "1px",
    color: "#191410",
    background: gold,
    padding: "3px 9px",
    borderRadius: "20px",
  },
  premiumInfo: {
    color: "#A79E90",
    fontSize: "13px",
    marginTop: "8px",
    marginBottom: 0,
    lineHeight: 1.5,
    paddingLeft: "29px",
  },
  formError: {
    color: "#F0857A",
    marginBottom: "14px",
    fontSize: "13.5px",
    fontWeight: 500,
  },
  btn: {
    width: "100%",
    padding: "15px",
    borderRadius: "14px",
    border: "none",
    background: `linear-gradient(135deg, ${ember}, ${gold})`,
    color: "#191410",
    fontSize: "16px",
    fontWeight: 700,
    cursor: "pointer",
    boxShadow: "0 10px 30px rgba(255,122,24,0.28)",
    transition: "transform 0.2s ease",
    marginTop: "4px",
    minHeight: "50px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  spinner: {
    width: "18px",
    height: "18px",
    border: "2.5px solid rgba(25,20,16,0.25)",
    borderTopColor: "#191410",
    borderRadius: "50%",
    animation: "nova-spin 0.7s linear infinite",
    display: "inline-block",
  },
  back: {
    color: "#8B92A6",
    textAlign: "center",
    marginTop: "20px",
    cursor: "pointer",
    fontSize: "13.5px",
    transition: "color 0.2s ease",
  },
  successState: {
    textAlign: "center",
    padding: "10px 0",
  },
  successMessage: {
    fontSize: "0.95rem",
    color: cream,
    textAlign: "center",
    marginBottom: 0,
    lineHeight: 1.5,
  },
};