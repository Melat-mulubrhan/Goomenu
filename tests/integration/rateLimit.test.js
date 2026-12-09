import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { once } from "node:events";
import { after, test } from "node:test";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "menunova-rate-"));
process.env.USE_LOCAL_DB = "true";
process.env.LOCAL_DB_PATH = path.join(dir, "db.json");
process.env.AUTH_SECRET = "rate-limit-test-secret-rate-limit";
process.env.BREVO_API_KEY = "";
process.env.RATE_LIMIT_MAX = "2";
delete process.env.RATE_LIMIT_DISABLED;
process.env.FRONTEND_URL = "http://localhost:1576";

const { createApp } = await import("../../server/index.js");
const server = createApp().listen(0, "127.0.0.1");
await once(server, "listening");
const base = `http://127.0.0.1:${server.address().port}`;
after(() => server.close());

test("login is throttled after repeated attempts", async () => {
  const attempt = () => fetch(`${base}/api/admin-login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "melhadiya10@gmail.com", password: "wrong-password" }),
  });

  assert.equal((await attempt()).status, 401);
  assert.equal((await attempt()).status, 401);
  assert.equal((await attempt()).status, 429);
});
