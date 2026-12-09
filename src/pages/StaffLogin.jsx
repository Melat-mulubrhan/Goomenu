import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { BACKEND, readApiJson, storeAuth } from "../lib/config";

export default function StaffLogin() {
  const { restaurantId } = useParams();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const response = await fetch(`${BACKEND}/api/staff/${encodeURIComponent(restaurantId)}/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: identifier.trim(), pin }),
      });
      const data = await readApiJson(response);
      if (!response.ok || !data.success) throw new Error(data.message || "Sign in failed.");
      storeAuth(data.token);
      const routes = {
        waiter: `/waiter/${encodeURIComponent(restaurantId)}/${encodeURIComponent(data.staff.id)}`,
        kitchen: `/kitchen/${encodeURIComponent(restaurantId)}`,
        manager: `/staff/${encodeURIComponent(restaurantId)}`,
      };
      navigate(routes[data.staffRole] || "/", { replace: true });
    } catch (loginError) {
      setError(loginError.message || "Could not sign in. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main style={styles.page}>
      <form style={styles.card} onSubmit={submit}>
        <div style={styles.brand}>MENUNOVA</div>
        <h1 style={styles.title}>Staff sign in</h1>
        <p style={styles.subtitle}>Use the account assigned by your restaurant manager.</p>
        <label style={styles.label} htmlFor="staff-identifier">Staff ID or username</label>
        <input
          id="staff-identifier"
          style={styles.input}
          autoComplete="username"
          autoCapitalize="none"
          value={identifier}
          onChange={(event) => setIdentifier(event.target.value)}
          required
        />
        <label style={styles.label} htmlFor="staff-pin">PIN</label>
        <input
          id="staff-pin"
          style={styles.input}
          type="password"
          inputMode="numeric"
          autoComplete="current-password"
          value={pin}
          onChange={(event) => setPin(event.target.value)}
          required
        />
        {error && <div role="alert" style={styles.error}>{error}</div>}
        <button style={styles.button} type="submit" disabled={submitting}>
          {submitting ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </main>
  );
}

const styles = {
  page: { minHeight: "100vh", display: "grid", placeItems: "center", background: "#FBFAF8", padding: 18, fontFamily: "Inter, sans-serif" },
  card: { width: "100%", maxWidth: 420, display: "grid", gap: 12, padding: "clamp(22px, 6vw, 36px)", background: "#fff", border: "1px solid #E8DFD8", borderRadius: 18, boxShadow: "0 16px 48px rgba(67,40,22,0.10)" },
  brand: { color: "#9A6A45", fontSize: 12, letterSpacing: "0.16em", fontWeight: 800 },
  title: { margin: "4px 0 0", color: "#211A17", fontSize: 28 },
  subtitle: { margin: "0 0 10px", color: "#76685D", fontSize: 14, lineHeight: 1.5 },
  label: { color: "#43372F", fontSize: 13, fontWeight: 700 },
  input: { width: "100%", boxSizing: "border-box", padding: "13px 14px", border: "1px solid #CDB8A5", borderRadius: 10, fontSize: 16, minHeight: 48 },
  error: { padding: 12, color: "#9B3027", background: "#FDECEC", borderRadius: 9, fontSize: 14 },
  button: { minHeight: 48, marginTop: 6, border: 0, borderRadius: 10, background: "#9A6A45", color: "#fff", fontSize: 16, fontWeight: 700, cursor: "pointer" },
};
