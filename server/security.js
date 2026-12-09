import crypto from "crypto";
import bcrypt from "bcrypt";
import { db } from "./db.js";

let fallbackSecret;
const dummyHash = bcrypt.hashSync("timing-placeholder", 10);
const exampleSecret = "replace-with-a-long-random-string";

export function validateAuthSecret(environment = process.env.NODE_ENV, configuredSecret = process.env.AUTH_SECRET) {
  if (environment !== "production") return;
  if (typeof configuredSecret !== "string" || configuredSecret.trim() === "") {
    throw new Error("AUTH_SECRET is required in production.");
  }
  if (
    configuredSecret !== configuredSecret.trim() ||
    Buffer.byteLength(configuredSecret, "utf8") < 32 ||
    configuredSecret === exampleSecret
  ) {
    throw new Error("AUTH_SECRET is invalid in production. Set a non-placeholder value containing at least 32 bytes.");
  }
}

function secret() {
  validateAuthSecret();
  if (process.env.AUTH_SECRET) return process.env.AUTH_SECRET;
  if (!fallbackSecret) fallbackSecret = crypto.randomBytes(32).toString("hex");
  return fallbackSecret;
}

export function signToken(payload, ttlSeconds = 60 * 60 * 12) {
  const body = { ...payload, exp: Math.floor(Date.now() / 1000) + ttlSeconds };
  const data = Buffer.from(JSON.stringify(body)).toString("base64url");
  const signature = crypto.createHmac("sha256", secret()).update(data).digest("base64url");
  return `${data}.${signature}`;
}

export function verifyToken(token) {
  if (typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  const [data, signature] = parts;
  const expected = crypto.createHmac("sha256", secret()).update(data).digest("base64url");
  const left = Buffer.from(signature);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !crypto.timingSafeEqual(left, right)) return null;
  try {
    const payload = JSON.parse(Buffer.from(data, "base64url").toString("utf8"));
    if (!payload || typeof payload !== "object" || Array.isArray(payload) ||
        !Number.isFinite(payload.exp) || payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

export function readAuth(req) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  const authenticated = verifyToken(token);
  if (authenticated) return authenticated;

  const isLoopbackRequest = ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.ip);
  const isTestRunner = process.argv.includes("--test");
  const localBypassEnabled =
    process.env.NODE_ENV === "development" &&
    process.env.DEV_AUTH_BYPASS === "true" &&
    !isTestRunner &&
    isLoopbackRequest;

  return localBypassEnabled ? { role: "admin", sub: "local-development", dev: true } : null;
}

export function requireRoles(...roles) {
  return (req, res, next) => {
    const payload = readAuth(req);
    if (!payload || (roles.length > 0 && !roles.includes(payload.role))) {
      return res.status(401).json({ success: false, message: "Authentication required." });
    }
    req.auth = payload;
    next();
  };
}

export function requireRestaurantAccess(req, res, next) {
  const payload = readAuth(req);
  const restaurantId = req.params.id || req.params.restaurantId;
  if (!payload) return res.status(401).json({ success: false, message: "Authentication required." });
  if (payload.role === "admin" || (payload.role === "owner" && String(payload.sub) === String(restaurantId))) {
    req.auth = payload;
    return next();
  }
  return res.status(403).json({ success: false, message: "You cannot change this restaurant." });
}

const hits = new Map();

export function rateLimit(max = Number(process.env.RATE_LIMIT_MAX || 30), windowMs = 60_000, keySelector) {
  return async (req, res, next) => {
    if (process.env.RATE_LIMIT_DISABLED === "true") return next();
    const key = `${req.path}:${keySelector ? keySelector(req) : req.ip}`;
    const now = Date.now();
    if (typeof db.consumeRateLimit === "function") {
      try {
        const allowed = await db.consumeRateLimit(key, max, windowMs);
        if (!allowed) {
          return res.status(429).json({ success: false, message: "Too many requests. Try again shortly." });
        }
        return next();
      } catch {
        console.error("shared rate limiter unavailable.");
        return res.status(503).json({ success: false, message: "Request protection is temporarily unavailable." });
      }
    }

    const entry = hits.get(key);
    if (!entry || now > entry.reset) {
      hits.set(key, { count: 1, reset: now + windowMs });
      return next();
    }
    entry.count += 1;
    if (entry.count > max) {
      return res.status(429).json({ success: false, message: "Too many requests. Try again shortly." });
    }
    next();
  };
}

export async function passwordMatches(password, hash) {
  if (!hash || !String(hash).startsWith("$2")) {
    await bcrypt.compare(String(password), dummyHash);
    return false;
  }
  return bcrypt.compare(String(password), hash);
}

export function publicError(message) {
  return { success: false, message };
}

export function stripInternalErrors(req, res, next) {
  const send = res.json.bind(res);
  res.json = (body) => {
    if (body && typeof body === "object" && !Array.isArray(body) && body.success === false) {
      const { debug, code, hint, details, stack, ...safe } = body;
      if (debug || code || hint || details || stack) {
        console.error("api error", { path: req.path, debug, code, hint, details, stack });
      }
      if (res.statusCode === 500) safe.message = "Server error.";
      return send(safe);
    }
    return send(body);
  };
  next();
}

export function securityHeaders(req, res, next) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Cache-Control", "no-store");
  next();
}

export function allowedOrigins() {
  return new Set(
    [process.env.FRONTEND_URL, "http://localhost:1576", "http://127.0.0.1:1576"].filter(Boolean)
  );
}

export function isAllowedOrigin(origin) {
  if (!origin) return true;
  if (allowedOrigins().has(origin)) return true;
  try {
    const url = new URL(origin);
    return url.protocol === "http:" && (url.hostname === "localhost" || url.hostname === "127.0.0.1");
  } catch {
    return false;
  }
}
