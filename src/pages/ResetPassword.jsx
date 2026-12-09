import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { BACKEND, readApiJson } from "../lib/config";

export default function ResetPassword() {
  const { token } = useParams();
  const navigate = useNavigate();

  const [status, setStatus] = useState(token ? "verifying" : "invalid"); // verifying | valid | invalid | success
  const [error, setError] = useState(token ? "" : "No reset token found in the link.");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [passwordStrength, setPasswordStrength] = useState(0);
  const [passwordStrengthText, setPasswordStrengthText] = useState("");
  const [accountType, setAccountType] = useState("admin");
  const [loginPath, setLoginPath] = useState("/admin-login");

  // ============================================================
  // VERIFY TOKEN ON LOAD
  // ============================================================
  useEffect(() => {
    const link = document.createElement("link");
    link.href =
      "https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,700&family=Inter:wght@400;500;600&display=swap";
    link.rel = "stylesheet";
    document.head.appendChild(link);

    if (!token) {
      return () => document.head.removeChild(link);
    }

    fetch(`${BACKEND}/api/verify-reset-token/${encodeURIComponent(token)}`)
      .then(async (res) => ({ response: res, data: await readApiJson(res) }))
      .then(({ response, data }) => {
        if (response.ok && data.success) {
          const nextAccountType = data.accountType === "restaurant" ? "restaurant" : "admin";
          setAccountType(nextAccountType);
          if (nextAccountType === "restaurant" && data.restaurantId) {
            setLoginPath(`/owner-login/${encodeURIComponent(data.restaurantId)}`);
          }
          setStatus("valid");
        } else {
          setStatus("invalid");
          setError(data.message || "Invalid or expired reset link.");
        }
      })
      .catch(() => {
        setStatus("invalid");
        setError("Cannot connect to the authentication server.");
      });

    return () => document.head.removeChild(link);
  }, [token]);

  // ============================================================
  // PASSWORD STRENGTH
  // ============================================================
  const calculatePasswordStrength = (pass) => {
    let strength = 0;
    if (pass.length >= 8) strength += 25;
    if (pass.length >= 12) strength += 25;
    if (/[a-z]/.test(pass) && /[A-Z]/.test(pass)) strength += 25;
    if (/\d/.test(pass)) strength += 12.5;
    if (/[^a-zA-Z0-9]/.test(pass)) strength += 12.5;

    setPasswordStrength(Math.min(strength, 100));

    if (strength < 30) setPasswordStrengthText("Weak");
    else if (strength < 60) setPasswordStrengthText("Fair");
    else if (strength < 80) setPasswordStrengthText("Good");
    else setPasswordStrengthText("Strong");
  };

  const handleNewPasswordChange = (e) => {
    const value = e.target.value;
    setNewPassword(value);
    if (value.length > 0) calculatePasswordStrength(value);
    else {
      setPasswordStrength(0);
      setPasswordStrengthText("");
    }
  };

  const getStrengthColor = () => {
    if (passwordStrength < 30) return "#EF4444";
    if (passwordStrength < 60) return "#F59E0B";
    if (passwordStrength < 80) return "#8B5CF6";
    return "#10B981";
  };

  // ============================================================
  // SUBMIT NEW PASSWORD
  // ============================================================
  const handleReset = async (e) => {
    e.preventDefault();
    setError("");

    if (newPassword.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch(`${BACKEND}/api/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword }),
      });
      const data = await readApiJson(res);

      if (data.success) {
        setStatus("success");
        setTimeout(() => navigate(loginPath), 3000);
      } else {
        setError(data.message || "Failed to reset password.");
      }
    } catch {
      setError("Cannot connect to the authentication server.");
    } finally {
      setLoading(false);
    }
  };

  // ============================================================
  // RENDER
  // ============================================================
  return (
    <div style={styles.container}>
      <div style={styles.bgImage}></div>
      <div style={styles.grain}></div>
      <div style={styles.vignette}></div>
      <div style={styles.glow}></div>

      <div
        style={{
          ...styles.card,
          animation: "nova-rise 0.7s cubic-bezier(0.16,1,0.3,1)",
        }}
      >
        <div style={styles.sealWrap}>
          <div style={styles.seal}>
            <i
              className="bi bi-shield-lock"
              style={{ color: "#0B0B0D", fontSize: "20px" }}
            ></i>
          </div>
        </div>

        <p style={styles.eyebrow}>MENU NOVA · SECURITY</p>

        {/* ===== VERIFYING ===== */}
        {status === "verifying" && (
          <>
            <h2 style={styles.title}>Verifying...</h2>
            <p style={styles.sub}>Checking your reset link</p>
            <div style={{ display: "flex", justifyContent: "center", padding: "20px" }}>
              <span style={styles.spinner}></span>
            </div>
          </>
        )}

        {/* ===== INVALID ===== */}
        {status === "invalid" && (
          <>
            <h2 style={styles.title}>Link Expired</h2>
            <p style={styles.sub}>
              This reset link is invalid or has expired (30 minute limit).
            </p>
            <div style={styles.errorBox}>
              <i className="bi bi-exclamation-circle"></i>
              {error}
            </div>
            <button
              style={styles.button}
              onClick={() => navigate(loginPath)}
            >
              <i className="bi bi-arrow-left"></i>
              Back to Login
            </button>
          </>
        )}

        {/* ===== SUCCESS ===== */}
        {status === "success" && (
          <>
            <h2 style={styles.title}>Password Reset!</h2>
            <p style={styles.sub}>
              Your password has been updated successfully.
            </p>
            <div style={styles.successBox}>
              <i className="bi bi-check-circle"></i>
              Redirecting to login...
            </div>
          </>
        )}

        {/* ===== VALID - SHOW FORM ===== */}
        {status === "valid" && (
          <>
            <h2 style={styles.title}>New Password</h2>
            <p style={styles.sub}>
              Choose a strong password to secure your {accountType === "restaurant" ? "restaurant" : "admin"} account.
            </p>

            <form onSubmit={handleReset}>
              <div style={styles.inputWrap}>
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="New Password"
                  value={newPassword}
                  onChange={handleNewPasswordChange}
                  style={styles.input}
                  autoFocus
                />
                <button
                  type="button"
                  style={styles.eyeBtn}
                  onClick={() => setShowPassword(!showPassword)}
                >
                  <i
                    className={
                      showPassword ? "bi bi-eye-slash" : "bi bi-eye"
                    }
                  ></i>
                </button>
              </div>

              {newPassword.length > 0 && (
                <div style={styles.strengthContainer}>
                  <div style={styles.strengthBar}>
                    <div
                      style={{
                        ...styles.strengthFill,
                        width: passwordStrength + "%",
                        background: getStrengthColor(),
                      }}
                    ></div>
                  </div>
                  <span
                    style={{
                      ...styles.strengthText,
                      color: getStrengthColor(),
                    }}
                  >
                    {passwordStrengthText}
                  </span>
                </div>
              )}

              <div style={styles.inputWrap}>
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Confirm New Password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  style={styles.input}
                />
              </div>

              {error && (
                <div style={styles.errorBox}>
                  <i className="bi bi-exclamation-circle"></i>
                  {error}
                </div>
              )}

              <button
                type="submit"
                style={styles.button}
                disabled={loading}
              >
                {loading ? (
                  <span style={styles.spinner}></span>
                ) : (
                  <>
                    <i className="bi bi-check2-circle"></i>
                    Reset Password
                  </>
                )}
              </button>
            </form>

            <p
              style={styles.back}
              onClick={() => navigate(loginPath)}
            >
              ← Back to Login
            </p>
          </>
        )}
      </div>

      <style>{`
        @keyframes nova-rise {
          from { opacity: 0; transform: translateY(24px) scale(0.97); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes nova-spin { to { transform: rotate(360deg); } }
        input::placeholder { color: #9a9284; }
        button:hover:not(:disabled) { transform: translateY(-2px); }
      `}</style>
    </div>
  );
}

// ============================================================
// STYLES — MATCHES ADMINLOGIN.JSX
// ============================================================
const styles = {
  container: {
    minHeight: "100vh",
    width: "100vw",
    position: "relative",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontFamily: "'Inter', Arial, sans-serif",
    backgroundColor: "#f0f1e3",
    overflow: "hidden",
  },

  bgImage: {
    position: "absolute",
    inset: 0,
    backgroundImage: "url('/digital-menu.jpg')",
    backgroundSize: "cover",
    backgroundPosition: "center",
    backgroundRepeat: "no-repeat",
    filter: "saturate(0.7) brightness(0.5)",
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

  vignette: {
    position: "absolute",
    inset: 0,
    zIndex: 1,
    background:
      "radial-gradient(ellipse at center, transparent 40%, rgba(219, 219, 236, 0.85) 100%)",
  },

  glow: {
    position: "absolute",
    top: "50%",
    left: "50%",
    width: "480px",
    height: "480px",
    transform: "translate(-50%,-50%)",
    background:
      "radial-gradient(circle, rgba(255,122,24,0.18) 0%, rgba(255,122,24,0) 70%)",
    zIndex: 1,
    pointerEvents: "none",
  },

  card: {
    position: "relative",
    zIndex: 2,
    maxWidth: "420px",
    width: "100%",
    background: "rgba(20,18,16,0.55)",
    backdropFilter: "blur(20px) saturate(140%)",
    WebkitBackdropFilter: "blur(20px) saturate(140%)",
    border: "1px solid rgba(255,255,255,0.08)",
    borderRadius: "28px",
    padding: "48px 42px 38px",
    boxShadow:
      "0 40px 90px rgba(0,0,0,0.65), inset 0 1px 0 rgba(255,255,255,0.06)",
    textAlign: "center",
  },

  sealWrap: {
    display: "flex",
    justifyContent: "center",
    marginBottom: "22px",
  },

  seal: {
    width: "52px",
    height: "52px",
    borderRadius: "50%",
    background: "linear-gradient(145deg, #E8C088, #B8894F)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    boxShadow: "0 8px 24px rgba(212,175,122,0.35)",
  },

  eyebrow: {
    fontSize: "11px",
    fontWeight: 600,
    letterSpacing: "2.5px",
    color: "#D4AF7A",
    marginBottom: "10px",
  },

  title: {
    fontFamily: "'Fraunces', serif",
    fontSize: "2.4rem",
    fontWeight: 600,
    color: "#F5F1EA",
    marginBottom: "8px",
    letterSpacing: "-0.5px",
  },

  sub: {
    fontSize: "0.95rem",
    color: "#B7ADA0",
    marginBottom: "18px",
    lineHeight: 1.5,
  },

  inputWrap: {
    position: "relative",
    marginBottom: "16px",
  },

  input: {
    width: "100%",
    padding: "15px 44px 15px 16px",
    borderRadius: "12px",
    border: "1px solid rgba(255,255,255,0.1)",
    fontSize: "16px",
    outline: "none",
    boxSizing: "border-box",
    background: "rgba(255,255,255,0.04)",
    color: "#F5F1EA",
    fontFamily: "'Inter', sans-serif",
    transition: "border-color 0.25s ease, background 0.25s ease",
  },

  eyeBtn: {
    position: "absolute",
    right: "10px",
    top: "50%",
    transform: "translateY(-50%)",
    background: "transparent",
    border: "none",
    color: "#9A9284",
    cursor: "pointer",
    fontSize: "16px",
  },

  strengthContainer: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    marginTop: "-8px",
    marginBottom: "16px",
  },

  strengthBar: {
    flex: 1,
    height: "4px",
    background: "rgba(255,255,255,0.08)",
    borderRadius: "2px",
    overflow: "hidden",
  },

  strengthFill: {
    height: "100%",
    borderRadius: "2px",
    transition: "width 0.3s ease",
  },

  strengthText: {
    fontSize: "11px",
    fontWeight: 600,
    minWidth: "40px",
  },

  errorBox: {
    padding: "10px 14px",
    borderRadius: "8px",
    background: "rgba(239,68,68,0.15)",
    border: "1px solid rgba(239,68,68,0.2)",
    color: "#EF4444",
    fontSize: "13px",
    marginBottom: "12px",
    display: "flex",
    alignItems: "center",
    gap: "8px",
  },

  successBox: {
    padding: "10px 14px",
    borderRadius: "8px",
    background: "rgba(16,185,129,0.15)",
    border: "1px solid rgba(16,185,129,0.2)",
    color: "#10B981",
    fontSize: "13px",
    marginBottom: "12px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "8px",
  },

  button: {
    width: "100%",
    padding: "15px",
    borderRadius: "14px",
    border: "none",
    background: "linear-gradient(135deg, #FF7A18, #D4AF7A)",
    color: "#191410",
    fontSize: "16px",
    fontWeight: 700,
    cursor: "pointer",
    boxShadow: "0 10px 30px rgba(255,122,24,0.28)",
    transition: "transform 0.2s ease, box-shadow 0.2s ease",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "8px",
    fontFamily: "'Inter', sans-serif",
    minHeight: "50px",
    marginTop: "8px",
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
    color: "#d4d9e7",
    marginTop: "16px",
    cursor: "pointer",
    fontSize: "13.5px",
    transition: "color 0.2s ease",
    display: "inline-block",
  },
};