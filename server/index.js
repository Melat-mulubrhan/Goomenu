import express from "express";
import cors from "cors";
import { pathToFileURL } from "url";
import { closeDatabase, connectDatabase, pingDatabase, useLocalDb } from "./db.js";
import authRoutes from "./routes/auth.js";
import restaurantRoutes from "./routes/restaurants.js";
import menuRoutes from "./routes/menu.js";
import orderRoutes from "./routes/orders.js";
import paymentRoutes from "./routes/payments.js";
import reviewRoutes from "./routes/reviews.js";
import operationsRoutes from "./routes/operations.js";
import { isAllowedOrigin, securityHeaders, stripInternalErrors, validateAuthSecret } from "./security.js";

export function createApp() {
  validateAuthSecret();
  const app = express();
  const configuredProxyHops = process.env.TRUST_PROXY_HOPS?.trim();
  const proxyHops = configuredProxyHops
    ? Number(configuredProxyHops)
    : process.env.NODE_ENV === "production"
      ? 1
      : false;
  if (proxyHops !== false && (!Number.isSafeInteger(proxyHops) || proxyHops < 0)) {
    throw new Error("TRUST_PROXY_HOPS must be a non-negative integer.");
  }
  app.set("trust proxy", proxyHops);
  app.disable("x-powered-by");
  app.use(securityHeaders);
  app.use(stripInternalErrors);
  app.use(cors({
    origin(origin, callback) {
      if (isAllowedOrigin(origin)) return callback(null, true);
      return callback(null, false);
    },
  }));
  app.use(express.json({ limit: "2mb" }));

  app.get("/", (req, res) => res.json({ ok: true, service: "menunova" }));
  app.get("/api/health", async (req, res) => {
    if (useLocalDb) {
      return res.json({ ok: true, mode: "local" });
    }
    try {
      await pingDatabase();
      return res.json({ ok: true, mode: "mongodb", connected: true });
    } catch {
      return res.status(503).json({ ok: false, mode: "mongodb", connected: false });
    }
  });

  app.use(authRoutes);
  app.use(restaurantRoutes);
  app.use(menuRoutes);
  app.use(orderRoutes);
  app.use(paymentRoutes);
  app.use(operationsRoutes);
  app.use(reviewRoutes);

  app.use("/api", (req, res) => {
    return res.status(404).json({ success: false, message: "API endpoint not found." });
  });

  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    if (err?.type === "entity.too.large") {
      return res.status(413).json({ success: false, message: "Request is too large." });
    }
    if (err instanceof SyntaxError && err.status === 400) {
      return res.status(400).json({ success: false, message: "Invalid JSON." });
    }
    console.error("unhandled:", err);
    return res.status(500).json({ success: false, message: "Server error." });
  });

  return app;
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isDirectRun) {
  const port = process.env.PORT || 5000;
  try {
    validateAuthSecret();
    await connectDatabase();
    const server = createApp().listen(port, "0.0.0.0", () => {
      const mode = useLocalDb ? "test-only local JSON" : "MongoDB Atlas";
      console.log(`MenuNova API running on http://0.0.0.0:${port} (${mode})`);
    });
    const shutdown = async () => {
      server.close(async () => {
        try {
          await closeDatabase();
        } catch {
          console.error("MongoDB connection could not be closed cleanly.");
          process.exitCode = 1;
        }
      });
    };
    process.once("SIGINT", shutdown);
    process.once("SIGTERM", shutdown);
  } catch (error) {
    console.error(error.message || "MongoDB startup failed.");
    process.exitCode = 1;
  }
}
