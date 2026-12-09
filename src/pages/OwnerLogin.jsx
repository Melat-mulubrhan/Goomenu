import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Eye, EyeOff, LockKeyhole, ArrowLeft, Utensils } from "lucide-react";
import { BACKEND, storeAuth } from "../lib/config";

export default function OwnerLogin() {
  const { restaurantId } = useParams();
  const navigate = useNavigate();
  const [restaurant, setRestaurant] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(() => {
    const message = sessionStorage.getItem("ownerAuthMessage");
    sessionStorage.removeItem("ownerAuthMessage");
    return message || "";
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`${BACKEND}/api/restaurants/${encodeURIComponent(restaurantId)}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok || !data?.id) throw new Error("Restaurant not found.");
        if (active) setRestaurant(data);
      })
      .catch(() => {
        if (active) setNotFound(true);
      });
    return () => {
      active = false;
    };
  }, [restaurantId]);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (!password.trim()) {
      setError("Enter your password to continue.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${BACKEND}/api/restaurant-login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ restaurantId, password: password.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || "Login failed.");

      const loggedInRestaurant = data.restaurant;
      storeAuth(data.token);
      localStorage.removeItem("isAdmin");
      sessionStorage.removeItem("isAdmin");
      localStorage.setItem("ownerLoggedIn", "true");
      localStorage.setItem("rememberedRestaurant", JSON.stringify({
        id: loggedInRestaurant.id,
        name: loggedInRestaurant.name || "",
      }));
      localStorage.setItem("currentUser", JSON.stringify({
        id: loggedInRestaurant.id,
        name: loggedInRestaurant.name || "Owner",
        role: "owner",
        restaurantId: loggedInRestaurant.id,
        restaurantName: loggedInRestaurant.name || "",
      }));
      sessionStorage.setItem("ownerLoggedIn", "true");
      sessionStorage.setItem("ownerRestaurantId", String(loggedInRestaurant.id));
      sessionStorage.setItem("ownerRestaurantName", loggedInRestaurant.name || "");
      navigate(`/owner/${loggedInRestaurant.id}`, { replace: true });
    } catch (err) {
      setError(err.message || "Unable to sign in. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (notFound) {
    return (
      <main style={S.page}>
        <section style={S.card}>
          <div style={S.logo}><Utensils size={20} /></div>
          <h1 style={S.title}>Restaurant not found</h1>
          <p style={S.sub}>This owner access link is invalid or the restaurant no longer exists.</p>
          <Link to="/" style={S.backLink}><ArrowLeft size={16} /> Back to MenuNova</Link>
        </section>
      </main>
    );
  }

  return (
    <main className="owner-login-page" style={S.page}>
      <style>{`
        @media (max-width: 760px) {
          .owner-login-page { display: block !important; }
          .owner-login-page > .owner-brand-panel { display: none !important; }
          .owner-login-page > .owner-form-panel { min-height: 100vh; padding: 18px !important; }
          .owner-login-page .owner-mobile-logo { display: flex !important; }
        }
      `}</style>
      <div className="owner-brand-panel" style={S.brandPanel}>
        <Link to="/" style={S.brand}><span style={S.brandMark}>N</span> MenuNova</Link>
        <div>
          <p style={S.kicker}>RESTAURANT OPERATIONS</p>
          <h2 style={S.panelTitle}>Run every service with confidence.</h2>
          <p style={S.panelCopy}>Manage your menu, orders, staff, and guest experience from one focused workspace.</p>
        </div>
        <p style={S.panelFoot}>Secure owner access</p>
      </div>
      <section className="owner-form-panel" style={S.formPanel}>
        <form onSubmit={submit} style={S.formCard}>
          <div className="owner-mobile-logo" style={S.mobileLogo}><span style={S.brandMark}>N</span> MenuNova</div>
          <p style={S.kicker}>OWNER ACCESS</p>
          <h1 style={S.title}>Welcome back</h1>
          <p style={S.sub}>{restaurant?.name || "Loading restaurant..."}</p>

          <label style={S.label} htmlFor="owner-password">Password</label>
          <div style={S.inputWrap}>
            <LockKeyhole size={18} color="#8b6a54" />
            <input
              id="owner-password"
              style={S.input}
              type={showPassword ? "text" : "password"}
              placeholder="Enter your password"
              value={password}
              onChange={(e) => { setPassword(e.target.value); setError(""); }}
              autoComplete="current-password"
            />
            <button type="button" style={S.iconButton} onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Hide password" : "Show password"}>
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>

          <div style={S.formMeta}>
            <span style={S.hint}>Use the password created for this restaurant.</span>
            <Link to={`/owner-forgot-password/${encodeURIComponent(restaurantId)}`} style={S.forgot}>Forgot password?</Link>
          </div>
          {error && <p role="alert" style={S.error}>{error}</p>}
          <button style={{ ...S.submit, ...(loading ? S.disabled : {}) }} disabled={loading} type="submit">
            {loading ? "Signing in..." : "Sign in to dashboard"}
          </button>
          <Link to="/" style={S.backLink}><ArrowLeft size={16} /> Back to MenuNova</Link>
        </form>
      </section>
    </main>
  );
}

const S = {
  page: { minHeight: "100vh", display: "grid", gridTemplateColumns: "minmax(280px, 0.9fr) minmax(420px, 1.1fr)", background: "#fbfaf8", color: "#211a17", fontFamily: "Inter, sans-serif" },
  brandPanel: { padding: "48px clamp(28px, 7vw, 110px)", background: "linear-gradient(145deg, #2a211d 0%, #171210 100%)", color: "#fffaf5", display: "flex", flexDirection: "column", justifyContent: "space-between", minHeight: "100vh" },
  brand: { display: "inline-flex", alignItems: "center", gap: 10, color: "#fffaf5", textDecoration: "none", fontFamily: "Fraunces, serif", fontSize: 24, fontWeight: 700 },
  brandMark: { display: "inline-flex", alignItems: "center", justifyContent: "center", width: 38, height: 38, borderRadius: 12, background: "#9a6a45", color: "#fff", fontFamily: "Fraunces, serif", fontSize: 21 },
  kicker: { color: "#9a6a45", fontSize: 11, letterSpacing: "0.16em", fontWeight: 800, margin: "0 0 14px" },
  panelTitle: { maxWidth: 430, fontFamily: "Fraunces, serif", fontSize: "clamp(34px, 4vw, 58px)", lineHeight: 1.04, margin: 0 },
  panelCopy: { maxWidth: 420, color: "#cdbfb6", lineHeight: 1.7, margin: "22px 0 0", fontSize: 15 },
  panelFoot: { color: "#a6958a", fontSize: 12, letterSpacing: "0.08em", textTransform: "uppercase" },
  formPanel: { display: "flex", alignItems: "center", justifyContent: "center", padding: 28 },
  formCard: { width: "100%", maxWidth: 440, background: "#fff", border: "1px solid #e8dfd8", borderRadius: 24, padding: "42px clamp(24px, 5vw, 48px)", boxShadow: "0 22px 60px rgba(42,33,29,0.10)" },
  mobileLogo: { display: "none", alignItems: "center", gap: 8, fontFamily: "Fraunces, serif", fontSize: 22, fontWeight: 700, marginBottom: 32 },
  title: { fontFamily: "Fraunces, serif", fontSize: 38, lineHeight: 1.1, margin: "0 0 8px", color: "#211a17" },
  sub: { color: "#796b63", fontSize: 14, margin: "0 0 32px", lineHeight: 1.5 },
  label: { display: "block", fontSize: 13, fontWeight: 700, marginBottom: 8, color: "#3d302a" },
  inputWrap: { display: "flex", alignItems: "center", gap: 10, border: "1px solid #d9cdc4", borderRadius: 12, padding: "0 13px", background: "#fff" },
  input: { flex: 1, minWidth: 0, border: 0, outline: 0, padding: "15px 0", color: "#211a17", fontSize: 15, background: "transparent" },
  iconButton: { border: 0, background: "transparent", color: "#806c5d", display: "grid", placeItems: "center", cursor: "pointer", padding: 4 },
  formMeta: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginTop: 12 },
  hint: { color: "#927f72", fontSize: 11, lineHeight: 1.4 },
  forgot: { color: "#7a5035", fontSize: 12, fontWeight: 700, textDecoration: "none", whiteSpace: "nowrap" },
  error: { color: "#a33d32", background: "#fff1ef", border: "1px solid #f0c4bd", borderRadius: 10, padding: "10px 12px", fontSize: 13, margin: "18px 0 0" },
  submit: { width: "100%", border: 0, borderRadius: 12, padding: 15, marginTop: 24, background: "#2a211d", color: "#fff", fontSize: 14, fontWeight: 800, cursor: "pointer" },
  disabled: { opacity: 0.65, cursor: "not-allowed" },
  backLink: { display: "inline-flex", alignItems: "center", gap: 7, color: "#796b63", fontSize: 13, textDecoration: "none", marginTop: 24 },
};
