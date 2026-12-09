import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { QRCodeCanvas } from "qrcode.react";
import { BACKEND, authHeaders, publicMenuUrl, getAppOrigin } from "../lib/config";

const cream = "#F5F1EA";
const gold = "#D4AF7A";
const ink = "#0B0B0D";

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

export default function OwnerQRGenerator() {
  const navigate = useNavigate();
  const [restaurants, setRestaurants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState(null);
  const [qrType, setQrType] = useState("menu"); // "menu", "owner", or "kitchen"

  useEffect(() => {
    const link = document.createElement("link");
    link.href =
      "https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,700&family=Inter:wght@400;500;600;700&display=swap";
    link.rel = "stylesheet";
    document.head.appendChild(link);
    return () => document.head.removeChild(link);
  }, []);

  useEffect(() => {
    let isMounted = true;
    (async () => {
      try {
        setLoading(true);
        const res = await fetch(`${BACKEND}/api/restaurants`, { headers: authHeaders() });
        const payload = await res.json();
        const list = Array.isArray(payload) ? payload : (payload.restaurants || []);
        if (isMounted) {
          setRestaurants(list);
          setLoading(false);
        }
      } catch (err) {
        console.warn("Failed to load restaurants from API:", err);
        const local = JSON.parse(localStorage.getItem("restaurants") || "[]");
        if (isMounted) {
          setRestaurants(local);
          setLoading(false);
        }
      }
    })();
    return () => {
      isMounted = false;
    };
  }, []);

  const getTargetUrl = (r) => {
    const id = r.id || r.restaurantId || r._id;
    if (qrType === "menu") {
      return publicMenuUrl(id);
    }
    if (qrType === "kitchen") {
      return `${getAppOrigin()}/kitchen/${encodeURIComponent(String(id))}`;
    }
    return `${getAppOrigin()}/owner-login/${encodeURIComponent(String(id))}`;
  };

  const copyLink = (id, link) => {
    navigator.clipboard.writeText(link);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const downloadQR = (r) => {
    const safeId = r.id || r.restaurantId;
    const canvas = document.getElementById(`qr-canvas-${safeId}`);
    if (!canvas) return;
    const link = document.createElement("a");
    const label = qrType === "menu" ? "Menu" : qrType === "kitchen" ? "Kitchen" : "Owner";
    link.download = `${r.name || "Restaurant"}-${label}-QR.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  const printQR = (r, url) => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      alert("Please allow popups to print QR codes.");
      return;
    }
    const canvas = document.getElementById(`qr-canvas-${r.id || r.restaurantId}`);
    if (!canvas) {
      printWindow.close();
      alert("The QR code is not ready to print.");
      return;
    }
    const qrImageUrl = canvas.toDataURL("image/png");
    const restaurantName = escapeHtml(r.name || "Restaurant");
    const escapedUrl = escapeHtml(url);
    const qrLabel = qrType === "menu" ? "Menu QR" : qrType === "kitchen" ? "Kitchen QR" : "Owner Login QR";
    const scanInstructions = qrType === "menu"
      ? "📱 Scan with phone to view customer menu"
      : qrType === "kitchen"
        ? "👨‍🍳 Restaurant Kitchen Dashboard"
        : "🔐 Owner Portal Access QR";
    printWindow.document.write(`
      <html>
        <head>
          <title>${restaurantName} - ${qrLabel}</title>
          <style>
            body { font-family: Arial, sans-serif; text-align: center; padding: 40px; background: white; }
            h1 { color: #D4AF7A; margin-bottom: 8px; }
            p { color: #666; margin: 4px 0 24px; font-size: 14px; }
            img { width: 300px; height: 300px; border: 2px solid #D4AF7A; border-radius: 12px; padding: 12px; }
            .url { font-size: 12px; color: #888; word-break: break-all; margin-top: 20px; }
          </style>
        </head>
        <body>
          <h1>${restaurantName}</h1>
          <p>${scanInstructions}</p>
          <img src="${qrImageUrl}" alt="QR Code" />
          <div class="url">${escapedUrl}</div>
          <script>window.onload = function() { setTimeout(window.print, 800); }</script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  return (
    <div style={styles.container}>
      <div style={styles.content}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
          <button style={styles.backBtn} onClick={() => navigate("/admin")}>
            ← Back to Admin
          </button>
          <div style={styles.typeToggle}>
            <button
              style={qrType === "menu" ? styles.toggleActive : styles.toggleBtn}
              onClick={() => setQrType("menu")}
            >
              🍽️ Customer Menu QR
            </button>
            <button
              style={qrType === "owner" ? styles.toggleActive : styles.toggleBtn}
              onClick={() => setQrType("owner")}
            >
              🔑 Owner Login QR
            </button>
            <button
              style={qrType === "kitchen" ? styles.toggleActive : styles.toggleBtn}
              onClick={() => setQrType("kitchen")}
            >
              👨‍🍳 Kitchen QR
            </button>
          </div>
        </div>

        <div style={styles.brandRow}>
          <span style={styles.brandLabel}>MenuNova · QR Code Management</span>
        </div>

        <h1 style={styles.title}>
          {qrType === "menu" ? "Customer Menu QR Codes" : "Owner Access QR Codes"}
        </h1>
        <p style={styles.subtitle}>
          {qrType === "menu"
            ? "Scan these QR codes to immediately open the restaurant's public digital menu on phone or desktop."
            : qrType === "kitchen"
              ? "Scan these QR codes to open the restaurant-specific Kitchen Dashboard."
              : "Scan these QR codes to open the owner login portal for each restaurant."}
        </p>

        {loading ? (
          <div style={styles.emptyState}>
            <p style={styles.empty}>Loading restaurant QR codes…</p>
          </div>
        ) : restaurants.length === 0 ? (
          <div style={styles.emptyState}>
            <p style={styles.empty}>No restaurants found in database.</p>
            <button style={styles.primaryBtn} onClick={() => navigate("/register")}>
              Register a Restaurant
            </button>
          </div>
        ) : (
          <div style={styles.grid}>
            {restaurants.map((r, i) => {
              const safeId = r.id || r.restaurantId;
              const targetUrl = getTargetUrl(r);
              const justCopied = copiedId === safeId;

              return (
                <div key={safeId || i} style={styles.card}>
                  <h3 style={styles.restName}>{r.name}</h3>
                  <p style={styles.owner}>{r.address || r.owner || "MenuNova Partner"}</p>
                  <div style={styles.qrWrapper}>
                    <QRCodeCanvas
                      id={`qr-canvas-${safeId}`}
                      value={targetUrl}
                      size={160}
                      includeMargin
                      bgColor="#ffffff"
                      fgColor="#0B0B0D"
                    />
                  </div>
                  <p style={styles.linkText}>{targetUrl}</p>

                  <div style={styles.btnGroup}>
                    <button
                      style={{
                        ...styles.copyBtn,
                        ...(justCopied ? styles.copyBtnDone : {}),
                      }}
                      onClick={() => copyLink(safeId, targetUrl)}
                    >
                      {justCopied ? "Copied ✓" : "Copy Link"}
                    </button>
                    <button style={styles.actionBtn} onClick={() => downloadQR(r)}>
                      Download
                    </button>
                    <button style={styles.actionBtn} onClick={() => printQR(r, targetUrl)}>
                      Print
                    </button>
                    <button
                      style={styles.viewBtn}
                      onClick={() => {
                        if (qrType === "menu") navigate(`/menu/${safeId}`);
                        else if (qrType === "kitchen") navigate(`/kitchen/${safeId}`);
                        else navigate(`/owner-login/${safeId}`);
                      }}
                    >
                      Open →
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

const styles = {
  container: {
    minHeight: "100vh",
    background: ink,
    color: cream,
    fontFamily: "Inter, sans-serif",
    padding: "32px 20px",
    display: "flex",
    justifyContent: "center",
  },
  content: {
    maxWidth: "1000px",
    width: "100%",
  },
  backBtn: {
    background: "rgba(255,255,255,0.06)",
    border: "1px solid rgba(255,255,255,0.12)",
    color: cream,
    padding: "10px 18px",
    borderRadius: "10px",
    fontSize: "13px",
    fontWeight: "600",
    cursor: "pointer",
  },
  typeToggle: {
    display: "flex",
    gap: "8px",
    background: "rgba(255,255,255,0.04)",
    padding: "4px",
    borderRadius: "12px",
    border: "1px solid rgba(255,255,255,0.08)",
  },
  toggleBtn: {
    background: "none",
    border: "none",
    color: "#B7ADA0",
    padding: "8px 14px",
    borderRadius: "8px",
    fontSize: "13px",
    fontWeight: "600",
    cursor: "pointer",
  },
  toggleActive: {
    background: "linear-gradient(135deg, #FF7A18, #D4AF7A)",
    border: "none",
    color: "#191410",
    padding: "8px 14px",
    borderRadius: "8px",
    fontSize: "13px",
    fontWeight: "700",
    cursor: "pointer",
  },
  brandRow: {
    marginBottom: "10px",
  },
  brandLabel: {
    fontSize: "12px",
    textTransform: "uppercase",
    letterSpacing: "0.1em",
    color: gold,
    fontWeight: "700",
  },
  title: {
    fontFamily: "Fraunces, serif",
    fontSize: "30px",
    margin: "0 0 8px",
    color: cream,
  },
  subtitle: {
    color: "#B7ADA0",
    fontSize: "14px",
    margin: "0 0 32px",
    maxWidth: "600px",
    lineHeight: "1.5",
  },
  emptyState: {
    textAlign: "center",
    padding: "60px 20px",
    background: "rgba(255,255,255,0.02)",
    border: "1px dashed rgba(255,255,255,0.1)",
    borderRadius: "16px",
  },
  empty: {
    color: "#B7ADA0",
    fontSize: "15px",
    marginBottom: "16px",
  },
  primaryBtn: {
    background: "linear-gradient(135deg, #FF7A18, #D4AF7A)",
    border: "none",
    color: "#191410",
    fontWeight: "700",
    padding: "12px 24px",
    borderRadius: "10px",
    cursor: "pointer",
    fontSize: "14px",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
    gap: "20px",
  },
  card: {
    background: "rgba(255,255,255,0.03)",
    border: "1px solid rgba(255,255,255,0.08)",
    borderRadius: "16px",
    padding: "20px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    textAlign: "center",
  },
  restName: {
    fontFamily: "Fraunces, serif",
    fontSize: "18px",
    margin: "0 0 4px",
    color: cream,
  },
  owner: {
    fontSize: "12px",
    color: "#B7ADA0",
    margin: "0 0 16px",
  },
  qrWrapper: {
    background: "white",
    padding: "10px",
    borderRadius: "12px",
    marginBottom: "12px",
    boxShadow: "0 4px 12px rgba(0,0,0,0.3)",
  },
  linkText: {
    fontSize: "11px",
    color: "#94A3B8",
    wordBreak: "break-all",
    margin: "0 0 16px",
    lineHeight: "1.4",
  },
  btnGroup: {
    display: "flex",
    flexWrap: "wrap",
    gap: "6px",
    justifyContent: "center",
    width: "100%",
  },
  copyBtn: {
    background: "rgba(255,255,255,0.08)",
    border: "1px solid rgba(255,255,255,0.12)",
    color: cream,
    padding: "7px 12px",
    borderRadius: "8px",
    fontSize: "12px",
    fontWeight: "600",
    cursor: "pointer",
  },
  copyBtnDone: {
    background: "#10B981",
    color: "#FFFFFF",
  },
  actionBtn: {
    background: "rgba(212,175,122,0.15)",
    border: "1px solid rgba(212,175,122,0.3)",
    color: gold,
    padding: "7px 12px",
    borderRadius: "8px",
    fontSize: "12px",
    fontWeight: "600",
    cursor: "pointer",
  },
  viewBtn: {
    background: "linear-gradient(135deg, #FF7A18, #D4AF7A)",
    border: "none",
    color: "#191410",
    padding: "7px 14px",
    borderRadius: "8px",
    fontSize: "12px",
    fontWeight: "700",
    cursor: "pointer",
  },
};
