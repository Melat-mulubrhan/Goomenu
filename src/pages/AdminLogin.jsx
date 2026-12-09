 import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { BACKEND, readApiJson, storeAuth } from "../lib/config";

export default function AdminLogin() {
  const [password, setPassword] = useState("");
  const [email, setEmail] = useState(() =>
    localStorage.getItem("rememberedAdminEmail") || "melhadiya10@gmail.com"
  );
  const [error, setError] = useState("");
  const [shake, setShake] = useState(false);
  const [loading, setLoading] = useState(false);

  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("melhadiya10@gmail.com");
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotMessage, setForgotMessage] = useState("");
  const [forgotError, setForgotError] = useState("");

  const [showChangePassword, setShowChangePassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [restaurantName, setRestaurantName] = useState("");

  // Change password states
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordStrength, setPasswordStrength] = useState(0);
  const [passwordStrengthText, setPasswordStrengthText] = useState("");

  const navigate = useNavigate();

  useEffect(() => {
    const link = document.createElement("link");
    link.href =
      "https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,700&family=Inter:wght@400;500;600&display=swap";
    link.rel = "stylesheet";
    document.head.appendChild(link);

    localStorage.removeItem("ownerPassword");
    localStorage.removeItem("rememberedOwner");
    localStorage.removeItem("adminPassword");

    const restaurants = JSON.parse(
      localStorage.getItem("restaurants") || "[]"
    );
    if (restaurants.length > 0) {
      setRestaurantName(restaurants[0]?.name || "Restaurant");
    }

    return () => document.head.removeChild(link);
  }, []);

  // ============================================================
  // GET STORED PASSWORD
  // ============================================================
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

    if (value.length > 0) {
      calculatePasswordStrength(value);
    } else {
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
  // ADMIN LOGIN
  // ============================================================
  const handleLogin = async (e) => {
    e.preventDefault();

    const trimmedPassword = password.trim();

    setError("");
    setLoading(true);

    try {
      const response = await fetch(`${BACKEND}/api/admin-login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: email.trim(),
          password: trimmedPassword,
        }),
      });

      const data = await readApiJson(response);

      if (!response.ok || !data.success) {
        setError(data.message || "Incorrect email or password.");
        setPassword("");
        setShake(true);
        setTimeout(() => setShake(false), 500);
        return;
      }

      localStorage.setItem("isAdmin", "true");
      localStorage.setItem("ownerLoggedIn", "true");
      localStorage.setItem("adminEmail", email.trim());
      storeAuth(data.token);
      localStorage.removeItem("rememberedOwner");

      if (rememberMe) {
        localStorage.setItem("rememberedAdminEmail", email.trim());
      } else {
        localStorage.removeItem("rememberedAdminEmail");
      }

      navigate("/admin");
    } catch (error) {
      console.error("Login error:", error);
      setError("Cannot connect to the authentication server.");
      setShake(true);
      setTimeout(() => setShake(false), 500);
    } finally {
      setLoading(false);
    }
  };

  // ============================================================
  // FORGOT PASSWORD
  // ============================================================
  const handleForgotPassword = async (e) => {
    e.preventDefault();

    setForgotError("");
    setForgotMessage("");

    if (!forgotEmail.trim()) {
      setForgotError("Please enter your admin email.");
      return;
    }

    setForgotLoading(true);

    try {
      const response = await fetch(`${BACKEND}/api/forgot-password`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: forgotEmail.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        setForgotError(data.message || "Failed to process password reset request.");
        return;
      }

      setForgotMessage(data.message || "If that email exists, a reset link was sent.");
    } catch (error) {
      console.error("Forgot password error:", error);
      setForgotError("Cannot connect to the authentication server.");
    } finally {
      setForgotLoading(false);
    }
  };

  // ============================================================
  // CHANGE PASSWORD (LOCAL)
  // ============================================================
  const handlePasswordChange = async () => {
    setPasswordError("");
    setPasswordSuccess("");

    if (!currentPassword) {
      setPasswordError("Please enter current password");
      return;
    }
    if (!newPassword) {
      setPasswordError("Please enter new password");
      return;
    }
    if (newPassword.length < 6) {
      setPasswordError("Password must be at least 6 characters");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("Passwords do not match");
      return;
    }

    try {
      const response = await fetch(`${BACKEND}/api/admin-change-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          currentPassword,
          newPassword,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        setPasswordError(data.message || "Could not change password.");
        return;
      }
    } catch {
      setPasswordError("Cannot connect to the authentication server.");
      return;
    }

    localStorage.removeItem("ownerPassword");
    localStorage.removeItem("adminPassword");
    localStorage.removeItem("password-owner");

    setPasswordSuccess("Password changed successfully!");
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setPasswordStrength(0);
    setPasswordStrengthText("");

    setTimeout(() => {
      setPasswordSuccess("");
      setShowChangePassword(false);
    }, 2000);
  };

  // ============================================================
  // FORGOT PASSWORD SCREEN
  // ============================================================
  if (showForgotPassword) {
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
            <div
              style={{
                ...styles.seal,
                background: "linear-gradient(145deg, #D4AF7A, #B8894F)",
              }}
            >
              <i
                className="bi bi-envelope"
                style={{ color: "#0B0B0D", fontSize: "20px" }}
              ></i>
            </div>
          </div>

          <p style={styles.eyebrow}>MENU NOVA · SECURITY</p>
          <h2 style={styles.title}>Forgot Password</h2>
          <p style={styles.sub}>
            Enter your admin email and we'll send you a secure password reset
            link.
          </p>

          <form onSubmit={handleForgotPassword}>
            <div style={styles.inputWrap}>
              <input
                type="email"
                placeholder="Admin Email"
                value={forgotEmail}
                onChange={(e) => {
                  setForgotEmail(e.target.value);
                  setForgotError("");
                  setForgotMessage("");
                }}
                style={styles.input}
                autoFocus
              />
            </div>

            {forgotError && (
              <div style={styles.errorBox}>
                <i className="bi bi-exclamation-circle"></i>
                {forgotError}
              </div>
            )}

            {forgotMessage && (
              <div style={styles.successBox}>
                <i className="bi bi-check-circle"></i>
                <div>
                  {forgotMessage}
                </div>
              </div>
            )}

            <button
              type="submit"
              style={styles.button}
              disabled={forgotLoading}
            >
              {forgotLoading ? (
                <span style={styles.spinner}></span>
              ) : (
                <>
                  <i className="bi bi-envelope"></i>
                  Send Reset Link
                </>
              )}
            </button>
          </form>

          <p
            style={styles.back}
            onClick={() => {
              setShowForgotPassword(false);
              setForgotError("");
              setForgotMessage("");
            }}
          >
            ← Back to Login
          </p>
        </div>

        <style>{`
          @keyframes nova-rise {
            from { opacity: 0; transform: translateY(24px) scale(0.97); }
            to { opacity: 1; transform: translateY(0) scale(1); }
          }
          @keyframes nova-spin { to { transform: rotate(360deg); } }
          input::placeholder { color: #9a9284; }
          button:hover:not(:disabled) { transform: translateY(-2px); }
          button:active:not(:disabled) { transform: translateY(0); }
        `}</style>
      </div>
    );
  }

  // ============================================================
  // CHANGE PASSWORD SCREEN
  // ============================================================
  if (showChangePassword) {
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
            <div
              style={{
                ...styles.seal,
                background: "linear-gradient(145deg, #D4AF7A, #B8894F)",
              }}
            >
              <i
                className="bi bi-key"
                style={{ color: "#0B0B0D", fontSize: "20px" }}
              ></i>
            </div>
          </div>

          <p style={styles.eyebrow}>MENU NOVA · SECURITY</p>
          <h2 style={styles.title}>Change Password</h2>
          <p style={styles.sub}>Update your owner account password</p>

          <div style={styles.passwordForm}>
            <div style={styles.inputGroup}>
              <label style={styles.label}>Current Password</label>
              <div style={styles.inputWrap}>
                <input
                  type={showCurrentPassword ? "text" : "password"}
                  style={styles.input}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter current password"
                />
                <button
                  type="button"
                  style={styles.eyeBtn}
                  onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                >
                  <i
                    className={
                      showCurrentPassword ? "bi bi-eye-slash" : "bi bi-eye"
                    }
                  ></i>
                </button>
              </div>
            </div>

            <div style={styles.inputGroup}>
              <label style={styles.label}>New Password</label>
              <div style={styles.inputWrap}>
                <input
                  type={showNewPassword ? "text" : "password"}
                  style={styles.input}
                  value={newPassword}
                  onChange={handleNewPasswordChange}
                  placeholder="Enter new password"
                />
                <button
                  type="button"
                  style={styles.eyeBtn}
                  onClick={() => setShowNewPassword(!showNewPassword)}
                >
                  <i
                    className={
                      showNewPassword ? "bi bi-eye-slash" : "bi bi-eye"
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
            </div>

            <div style={styles.inputGroup}>
              <label style={styles.label}>Confirm Password</label>
              <div style={styles.inputWrap}>
                <input
                  type={showConfirmPassword ? "text" : "password"}
                  style={styles.input}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm new password"
                />
                <button
                  type="button"
                  style={styles.eyeBtn}
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                >
                  <i
                    className={
                      showConfirmPassword ? "bi bi-eye-slash" : "bi bi-eye"
                    }
                  ></i>
                </button>
              </div>
            </div>

            {passwordError && (
              <div style={styles.errorBox}>
                <i className="bi bi-exclamation-circle"></i>
                {passwordError}
              </div>
            )}

            {passwordSuccess && (
              <div style={styles.successBox}>
                <i className="bi bi-check-circle"></i>
                {passwordSuccess}
              </div>
            )}

            <button
              type="button"
              style={styles.updateBtn}
              onClick={handlePasswordChange}
            >
              <i className="bi bi-key"></i>
              Update Password
            </button>

            <p
              style={styles.back}
              onClick={() => setShowChangePassword(false)}
            >
              ← Back to Login
            </p>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================
  // LOGIN SCREEN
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
          animation: shake
            ? "nova-shake 0.5s ease"
            : "nova-rise 0.7s cubic-bezier(0.16,1,0.3,1)",
        }}
      >
        <div style={styles.sealWrap}>
          <div style={styles.seal}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <path
                d="M6 10V8a6 6 0 1112 0v2"
                stroke="#0B0B0D"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              <rect
                x="4"
                y="10"
                width="16"
                height="11"
                rx="2.5"
                fill="#0B0B0D"
              />
            </svg>
          </div>
        </div>

        <p style={styles.eyebrow}>MENU NOVA · OWNER ACCESS</p>
        <h2 style={styles.title}>Welcome Back</h2>
        <p style={styles.sub}>{restaurantName || "Restaurant"}</p>

        <form onSubmit={handleLogin}>
          <div style={styles.inputWrap}>
            <input
              type="email"
              placeholder="Admin Email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setError("");
              }}
              style={styles.input}
              autoComplete="email"
            />
            <div style={styles.inputLine}></div>
          </div>

          <div style={styles.inputWrap}>
            <input
              type="password"
              placeholder="Owner Password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setError("");
              }}
              style={styles.input}
              autoComplete="current-password"
            />
            <div style={styles.inputLine}></div>
          </div>

          <div style={styles.optionsRow}>
            <label style={styles.rememberMe}>
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                style={styles.checkbox}
              />
              Remember me
            </label>

            <p
              style={styles.forgotPassword}
              onClick={() => {
                setForgotEmail(email || "melhadiya10@gmail.com");
                setShowForgotPassword(true);
                setError("");
              }}
            >
              Forgot password?
            </p>
          </div>

          {error && <p style={styles.error}>{error}</p>}

          <button type="submit" style={styles.button} disabled={loading}>
            {loading ? <span style={styles.spinner}></span> : "Sign In"}
          </button>
        </form>

        <div style={styles.links}>
          <p style={styles.back} onClick={() => navigate("/")}>
            ← Back to Home
          </p>
        </div>
      </div>

      <style>{`
        @keyframes nova-rise {
          from { opacity: 0; transform: translateY(24px) scale(0.97); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes nova-shake {
          10%, 90% { transform: translateX(-2px); }
          20%, 80% { transform: translateX(4px); }
          30%, 50%, 70% { transform: translateX(-8px); }
          40%, 60% { transform: translateX(8px); }
        }
        @keyframes nova-spin { to { transform: rotate(360deg); } }
        input::placeholder { color: #9a9284; }
        button:hover:not(:disabled) { transform: translateY(-2px); }
        button:active:not(:disabled) { transform: translateY(0); }
      `}</style>
    </div>
  );
}

// ============================================================
// STYLES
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
    fontFamily: "'Inter', sans-serif",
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
    padding: "15px 16px",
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

  inputLine: {
    position: "absolute",
    bottom: 0,
    left: "16px",
    right: "16px",
    height: "2px",
    background: "linear-gradient(90deg, #FF7A18, #D4AF7A)",
    transform: "scaleX(0)",
    transformOrigin: "center",
    transition: "transform 0.3s ease",
    borderRadius: "2px",
  },

  optionsRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "16px",
  },

  rememberMe: {
    color: "#B7ADA0",
    fontSize: "13px",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    gap: "6px",
  },

  checkbox: {
    width: "16px",
    height: "16px",
    cursor: "pointer",
    accentColor: "#FF7A18",
  },

  forgotPassword: {
    color: "#D4AF7A",
    fontSize: "13px",
    cursor: "pointer",
    transition: "color 0.2s ease",
  },

  error: {
    color: "#F0857A",
    marginBottom: "14px",
    fontSize: "13.5px",
    fontWeight: 500,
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
    marginTop: "12px",
    cursor: "pointer",
    fontSize: "13.5px",
    transition: "color 0.2s ease",
    display: "inline-block",
  },

  links: {
    display: "flex",
    justifyContent: "center",
    marginTop: "16px",
    flexWrap: "wrap",
    gap: "8px",
  },

  passwordForm: {
    textAlign: "left",
  },

  inputGroup: {
    marginBottom: "14px",
  },

  label: {
    fontSize: "12px",
    fontWeight: 600,
    color: "#9A9284",
    display: "block",
    marginBottom: "4px",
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
    marginTop: "6px",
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
    gap: "8px",
  },

  updateBtn: {
    width: "100%",
    padding: "14px",
    borderRadius: "12px",
    border: "none",
    background: "linear-gradient(135deg, #D4AF7A, #B8894F)",
    color: "#0B0B0D",
    fontSize: "15px",
    fontWeight: 700,
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "8px",
    transition: "all 0.2s ease",
    marginTop: "8px",
  },
};