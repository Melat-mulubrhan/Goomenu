import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Mail, Utensils } from "lucide-react";
import { BACKEND, readApiJson } from "../lib/config";

export default function OwnerForgotPassword() {
  const { restaurantId } = useParams();
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setMessage("");
    setError("");

    if (!email.trim()) {
      setError("Enter your registered restaurant email.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${BACKEND}/api/restaurant-forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await readApiJson(response);
      if (!response.ok || !data.success) {
        throw new Error(data.message || "Could not process your request.");
      }
      setMessage(data.message);
    } catch (requestError) {
      setError(requestError.message || "Cannot connect to the authentication server.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main style={styles.page}>
      <section style={styles.card}>
        <Link to="/" style={styles.brand}><span style={styles.brandMark}>N</span> MenuNova</Link>
        <div style={styles.icon}><Mail size={21} /></div>
        <p style={styles.kicker}>RESTAURANT ACCESS</p>
        <h1 style={styles.title}>Forgot your password?</h1>
        <p style={styles.copy}>
          Enter the email registered to your restaurant. If it matches an account, we’ll email a secure reset link that expires in 30 minutes.
        </p>
        <form onSubmit={submit}>
          <label htmlFor="restaurant-reset-email" style={styles.label}>Registered email</label>
          <div style={styles.inputWrap}>
            <Mail size={17} color="#8b6a54" />
            <input
              id="restaurant-reset-email"
              type="email"
              required
              autoComplete="email"
              style={styles.input}
              placeholder="you@restaurant.com"
              value={email}
              onChange={(event) => { setEmail(event.target.value); setError(""); setMessage(""); }}
            />
          </div>
          {error && <p role="alert" style={styles.error}>{error}</p>}
          {message && <p role="status" style={styles.success}>{message}</p>}
          <button type="submit" disabled={loading} style={{ ...styles.submit, ...(loading ? styles.disabled : {}) }}>
            {loading ? "Sending request..." : "Send reset link"}
          </button>
        </form>
        <Link to={`/owner-login/${encodeURIComponent(restaurantId)}`} style={styles.back}><ArrowLeft size={16} /> Back to restaurant login</Link>
        <div style={styles.secure}><Utensils size={14} /> Password reset links are single-use and time-limited.</div>
      </section>
    </main>
  );
}

const styles = {
  page: { minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "#fbfaf8", color: "#211a17", fontFamily: "Inter, sans-serif" },
  card: { width: "100%", maxWidth: 470, background: "#fff", border: "1px solid #e8dfd8", borderRadius: 24, padding: "38px clamp(24px, 6vw, 48px)", boxShadow: "0 22px 60px rgba(42,33,29,0.10)" },
  brand: { display: "inline-flex", alignItems: "center", gap: 9, color: "#211a17", textDecoration: "none", fontFamily: "Fraunces, serif", fontSize: 22, fontWeight: 700, marginBottom: 34 },
  brandMark: { display: "grid", placeItems: "center", width: 34, height: 34, borderRadius: 10, background: "#9a6a45", color: "#fff" },
  icon: { display: "grid", placeItems: "center", width: 46, height: 46, borderRadius: 14, color: "#7a5035", background: "#f5ebe4", marginBottom: 22 },
  kicker: { color: "#9a6a45", fontSize: 10, letterSpacing: "0.16em", fontWeight: 800, margin: "0 0 10px" },
  title: { fontFamily: "Fraunces, serif", fontSize: 34, lineHeight: 1.12, margin: "0 0 12px" },
  copy: { color: "#796b63", fontSize: 14, lineHeight: 1.6, margin: "0 0 26px" },
  label: { display: "block", fontSize: 13, fontWeight: 700, color: "#3d302a", marginBottom: 8 },
  inputWrap: { display: "flex", alignItems: "center", gap: 10, border: "1px solid #d9cdc4", borderRadius: 12, padding: "0 13px", background: "#fff" },
  input: { flex: 1, minWidth: 0, border: 0, outline: 0, padding: "15px 0", color: "#211a17", fontSize: 15, background: "transparent" },
  error: { color: "#a33d32", background: "#fff1ef", border: "1px solid #f0c4bd", borderRadius: 10, padding: "10px 12px", fontSize: 13 },
  success: { color: "#486344", background: "#f0f7ed", border: "1px solid #d5e6cf", borderRadius: 10, padding: "10px 12px", fontSize: 13, lineHeight: 1.5 },
  submit: { width: "100%", border: 0, borderRadius: 12, padding: 15, marginTop: 20, background: "#2a211d", color: "#fff", fontSize: 14, fontWeight: 800, cursor: "pointer" },
  disabled: { opacity: 0.65, cursor: "not-allowed" },
  back: { display: "inline-flex", alignItems: "center", gap: 7, color: "#796b63", fontSize: 13, textDecoration: "none", marginTop: 24 },
  secure: { display: "flex", alignItems: "center", gap: 7, color: "#927f72", fontSize: 11, marginTop: 26, paddingTop: 17, borderTop: "1px solid #eee8e3" },
};
