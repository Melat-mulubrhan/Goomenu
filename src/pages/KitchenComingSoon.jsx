import { useNavigate, useParams } from "react-router-dom";

export default function KitchenComingSoon({ embedded = false }) {
  const navigate = useNavigate();
  const { restaurantId } = useParams();

  const content = (
    <div style={styles.card}>
      <div style={styles.iconCircle}>
        <i className="bi bi-egg-fried" style={styles.icon}></i>
      </div>
      <div style={styles.badge}>FEATURE IN DEVELOPMENT</div>
      <h1 style={styles.title}>Kitchen Display System</h1>
      <h2 style={styles.subtitle}>Coming Soon</h2>
      <p style={styles.description}>
        Our line-side order display and real-time kitchen ticket management system is currently under active development.
        Direct ticket routing, prep-station timers, and automated kitchen notifications will be available in an upcoming update.
      </p>

      {!embedded && (
        <div style={styles.btnRow}>
          {restaurantId ? (
            <button style={styles.primaryBtn} onClick={() => navigate(`/owner/${restaurantId}`)}>
              ← Back to Dashboard
            </button>
          ) : (
            <button style={styles.primaryBtn} onClick={() => navigate("/")}>
              ← Back to Home
            </button>
          )}
        </div>
      )}
    </div>
  );

  if (embedded) {
    return <div style={{ width: "100%", padding: "20px 0" }}>{content}</div>;
  }

  return <div style={styles.page}>{content}</div>;
}

const styles = {
  page: {
    minHeight: "100vh",
    background: "#0B0B0D",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "24px",
    fontFamily: "Inter, sans-serif",
  },
  card: {
    maxWidth: 540,
    width: "100%",
    padding: "40px 32px",
    background: "rgba(255, 255, 255, 0.03)",
    border: "1px solid rgba(255, 255, 255, 0.08)",
    borderRadius: "20px",
    textAlign: "center",
    boxShadow: "0 20px 40px rgba(0,0,0,0.4)",
    backdropFilter: "blur(10px)",
  },
  iconCircle: {
    width: "72px",
    height: "72px",
    borderRadius: "50%",
    background: "rgba(255, 122, 24, 0.12)",
    border: "1px solid rgba(255, 122, 24, 0.25)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    margin: "0 auto 20px",
  },
  icon: {
    fontSize: "32px",
    color: "#FF7A18",
  },
  badge: {
    display: "inline-block",
    fontSize: "11px",
    fontWeight: "700",
    letterSpacing: "0.1em",
    color: "#D4AF7A",
    background: "rgba(212, 175, 122, 0.12)",
    padding: "5px 12px",
    borderRadius: "20px",
    marginBottom: "16px",
  },
  title: {
    fontFamily: "Fraunces, serif",
    fontSize: "28px",
    color: "#F5F1EA",
    margin: "0 0 6px",
  },
  subtitle: {
    fontSize: "18px",
    color: "#FF7A18",
    fontWeight: "600",
    margin: "0 0 16px",
  },
  description: {
    color: "#B7ADA0",
    fontSize: "14px",
    lineHeight: "1.6",
    margin: "0 auto 28px",
    maxWidth: "440px",
  },
  btnRow: {
    display: "flex",
    justifyContent: "center",
    gap: "12px",
  },
  primaryBtn: {
    padding: "12px 24px",
    background: "linear-gradient(135deg, #FF7A18, #D4AF7A)",
    border: "none",
    borderRadius: "12px",
    color: "#191410",
    fontSize: "14px",
    fontWeight: "700",
    cursor: "pointer",
    transition: "transform 0.15s ease",
  },
};
