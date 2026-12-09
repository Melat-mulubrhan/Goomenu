import { Router } from "express";
import bcrypt from "bcrypt";
import crypto from "crypto";
import { db } from "../db.js";
import { missingBrevoConfig, sendBrevoEmail } from "../mail.js";
import { passwordMatches, rateLimit, signToken } from "../security.js";

const router = Router();

function hashResetToken(token) {
  return crypto.createHash("sha256").update(String(token)).digest("hex");
}

function resetUrl(token) {
  const origin = process.env.FRONTEND_URL || process.env.VITE_APP_URL || "http://localhost:1576";
  return `${String(origin).replace(/\/$/, "")}/reset-password/${token}`;
}

function missingResetConfig() {
  const missing = missingBrevoConfig();
  if (process.env.NODE_ENV === "production" && !process.env.FRONTEND_URL?.trim()) {
    missing.push("FRONTEND_URL");
  }
  return missing;
}

function validEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function restaurantResetResponse(res) {
  return res.json({
    success: true,
    message: "If an account is registered with that email, a reset link will be sent.",
  });
}

function resetEmailHtml(url) {
  return `
    <div style="font-family:Inter,Arial,sans-serif;max-width:520px;margin:auto;">
      <h2 style="color:#0B0B0D;">Reset your MenuNova password</h2>
      <p>Click the button below to choose a new password. Link expires in 30 minutes.</p>
      <p style="margin:24px 0;">
        <a href="${url}" style="background:linear-gradient(135deg,#9a6a45,#d4af7a);color:#191410;font-weight:700;padding:14px 22px;border-radius:12px;text-decoration:none;display:inline-block;">Reset Password</a>
      </p>
      <p style="color:#999;font-size:12px;word-break:break-all;">${url}</p>
    </div>
  `;
}

router.post("/api/admin-login", rateLimit(), async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ success: false, message: "Email and password required." });
    }

    const { data: admin, error } = await db
      .from("admins")
      .select("id, email, password_hash")
      .eq("email", String(email).trim().toLowerCase())
      .maybeSingle();

    if (error) {
      console.error("admin-login db error:", error);
      return res.status(500).json({
        success: false,
        message: "Server error.",
        debug: error.message,
        code: error.code,
        hint: error.hint,
      });
    }
    const ok = await passwordMatches(password, admin?.password_hash);
    if (!admin || !ok) {
      return res.status(401).json({ success: false, message: "Incorrect email or password." });
    }

    return res.json({
      success: true,
      token: signToken({ role: "admin", sub: admin.id, email: admin.email }),
      admin: { id: admin.id, email: admin.email },
    });
  } catch (err) {
    console.error("admin-login:", err);
    return res.status(500).json({ success: false, message: "Server error.", debug: err.message });
  }
});

router.post("/api/forgot-password", rateLimit(), async (req, res) => {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    if (!validEmail(email)) return res.status(400).json({ success: false, message: "A valid email is required." });
    const missingConfig = missingResetConfig();
    if (missingConfig.length) {
      return res.status(503).json({
        success: false,
        message: `Password reset email is not configured. Set: ${missingConfig.join(", ")}.`,
        missingConfig,
      });
    }

    const { data: admin, error: lookupError } = await db
      .from("admins")
      .select("id, email")
      .eq("email", email)
      .maybeSingle();

    if (lookupError) {
      console.error("forgot-password admin lookup failed:", {
        code: typeof lookupError.code === "number" ? lookupError.code : "DATABASE_ERROR",
      });
      return res.status(500).json({ success: false, message: "Server error." });
    }

    if (!admin) {
      return res.json({ success: true, message: "If that email exists, a reset link was sent." });
    }

    const token = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 1000 * 60 * 30).toISOString();
    const { error: insErr } = await db.from("password_resets").insert({
      admin_id: admin.id,
      token: hashResetToken(token),
      expires_at: expiresAt,
      used: false,
    });
    if (insErr) {
      console.error("forgot-password insert:", insErr);
      return res.status(500).json({ success: false, message: "Server error." });
    }

    const emailRes = await sendBrevoEmail({
      to: admin.email,
      subject: "Reset your MenuNova admin password",
      html: resetEmailHtml(resetUrl(token)),
    });

    if (!emailRes?.success) {
      await db.from("password_resets").update({ used: true }).eq("token", hashResetToken(token));
      console.error("forgot-password email delivery failed:", {
        status: emailRes?.status || "unavailable",
        missingConfig: emailRes?.missingConfig,
        error: emailRes?.error,
      });
      return res.status(emailRes?.missingConfig?.length ? 503 : 502).json({
        success: false,
        message: emailRes?.missingConfig?.length
          ? `Password reset email is not configured. Set: ${emailRes.missingConfig.join(", ")}.`
          : "Reset email could not be sent. Please try again later.",
        ...(emailRes?.missingConfig?.length ? { missingConfig: emailRes.missingConfig } : {}),
      });
    }

    return res.json({ success: true, message: "If that email exists, a reset link was sent." });
  } catch (err) {
    console.error("forgot-password:", err.message);
    return res.status(500).json({ success: false, message: "Server error.", debug: err.message });
  }
});

router.post("/api/restaurant-forgot-password", rateLimit(5), async (req, res) => {
  try {
    const cleanEmail = String(req.body?.email || "").trim().toLowerCase();
    if (!validEmail(cleanEmail)) return res.status(400).json({ success: false, message: "A valid email is required." });
    const missingConfig = missingResetConfig();
    if (missingConfig.length) {
      return res.status(503).json({
        success: false,
        message: `Password reset email is not configured. Set: ${missingConfig.join(", ")}.`,
        missingConfig,
      });
    }

    const { data: restaurants, error } = await db
      .from("restaurants")
      .select("id, name, email")
      .eq("email", cleanEmail);
    if (error) {
      console.error("restaurant-forgot-password lookup:", error);
      return res.status(500).json({ success: false, message: "Server error." });
    }

    for (const restaurant of restaurants || []) {
      if (!restaurant.email) continue;

      const token = crypto.randomBytes(32).toString("hex");
      const { error: insertError } = await db.from("password_resets").insert({
        restaurant_id: restaurant.id,
        token: hashResetToken(token),
        expires_at: new Date(Date.now() + 1000 * 60 * 30).toISOString(),
        used: false,
      });
      if (insertError) {
        console.error("restaurant-forgot-password insert:", insertError);
        return restaurantResetResponse(res);
      }

      const emailRes = await sendBrevoEmail({
        to: restaurant.email,
        subject: "Reset your MenuNova restaurant password",
        html: resetEmailHtml(resetUrl(token)),
      });
      if (!emailRes?.success) {
        const { error: invalidateError } = await db
          .from("password_resets")
          .update({ used: true })
          .eq("token", hashResetToken(token));
        if (invalidateError) {
          console.error("restaurant password reset token invalidation failed:", invalidateError);
        }
        console.error("restaurant password reset email delivery failed:", {
          status: emailRes?.status || "unavailable",
          missingConfig: emailRes?.missingConfig,
          error: emailRes?.error,
        });
        return restaurantResetResponse(res);
      }
    }

    return restaurantResetResponse(res);
  } catch (err) {
    console.error("restaurant-forgot-password:", err);
    return res.status(500).json({ success: false, message: "Server error." });
  }
});

router.post("/api/admin-change-password", rateLimit(), async (req, res) => {
  try {
    const { email, currentPassword, newPassword } = req.body || {};
    if (!email || !currentPassword || !newPassword) {
      return res.status(400).json({ success: false, message: "Missing fields." });
    }
    if (String(newPassword).length < 6) {
      return res.status(400).json({ success: false, message: "Password must be at least 6 characters." });
    }

    const { data: admin, error } = await db
      .from("admins")
      .select("id, password_hash")
      .eq("email", String(email).trim().toLowerCase())
      .maybeSingle();
    if (error) {
      console.error("admin-change-password:", error);
      return res.status(500).json({ success: false, message: "Server error.", debug: error.message });
    }

    const ok = await passwordMatches(currentPassword, admin?.password_hash);
    if (!admin || !ok) {
      return res.status(401).json({ success: false, message: "Current password is incorrect." });
    }

    const hash = await bcrypt.hash(String(newPassword), 10);
    const { error: updateError } = await db
      .from("admins")
      .update({ password_hash: hash, updated_at: new Date().toISOString() })
      .eq("id", admin.id);
    if (updateError) throw updateError;
    return res.json({ success: true, message: "Password updated." });
  } catch (err) {
    console.error("admin-change-password:", err);
    return res.status(500).json({ success: false, message: "Server error.", debug: err.message });
  }
});

router.get("/api/verify-reset-token/:token", rateLimit(), async (req, res) => {
  try {
    const { data: reset, error } = await db
      .from("password_resets")
      .select("id, expires_at, used, admin_id, restaurant_id")
      .eq("token", hashResetToken(req.params.token))
      .maybeSingle();
    if (error) throw error;
    if (!reset || reset.used || new Date(reset.expires_at) < new Date()) {
      return res.status(400).json({ success: false, message: "Invalid or expired reset link." });
    }
    return res.json({
      success: true,
      accountType: reset.restaurant_id ? "restaurant" : "admin",
      ...(reset.restaurant_id ? { restaurantId: reset.restaurant_id } : {}),
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.post("/api/reset-password", rateLimit(), async (req, res) => {
  try {
    const { token, newPassword } = req.body || {};
    if (!token || !newPassword) {
      return res.status(400).json({ success: false, message: "Token and new password required." });
    }
    if (String(newPassword).length < 6) {
      return res.status(400).json({ success: false, message: "Password must be at least 6 characters." });
    }

    const { data: reset, error: lookupErr } = await db
      .from("password_resets")
      .select("id, admin_id, restaurant_id, expires_at, used")
      .eq("token", hashResetToken(token))
      .maybeSingle();
    if (lookupErr) throw lookupErr;
    if (!reset) return res.status(400).json({ success: false, message: "Invalid reset link." });
    if (reset.used) return res.status(400).json({ success: false, message: "This link was already used." });
    if (new Date(reset.expires_at) < new Date()) {
      return res.status(400).json({ success: false, message: "Reset link has expired." });
    }

    const targetTable = reset.restaurant_id ? "restaurants" : "admins";
    const targetId = reset.restaurant_id || reset.admin_id;
    if (!targetId) return res.status(400).json({ success: false, message: "Invalid reset link." });

    const { data: claimed, error: claimError } = await db
      .from("password_resets")
      .update({ used: true })
      .eq("id", reset.id)
      .eq("used", false)
      .select("id")
      .single();
    if (claimError?.code === "PGRST116" || !claimed) {
      return res.status(400).json({ success: false, message: "This link was already used." });
    }
    if (claimError) throw claimError;

    const hash = await bcrypt.hash(String(newPassword), 10);
    const passwordColumn = targetTable === "restaurants" ? "password" : "password_hash";
    const { error: updateError } = await db
      .from(targetTable)
      .update({ [passwordColumn]: hash, updated_at: new Date().toISOString() })
      .eq("id", targetId);
    if (updateError) throw updateError;
    return res.json({ success: true, message: "Password reset successfully." });
  } catch (err) {
    console.error("reset-password:", err);
    return res.status(500).json({ success: false, message: "Server error.", debug: err.message });
  }
});

export default router;
