import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";

process.env.AUTH_SECRET = "unit-test-secret-unit-test-secret";

const { passwordMatches, signToken, validateAuthSecret, verifyToken } = await import("../../server/security.js");

function runProductionStartup(authSecret) {
  const projectRoot = fileURLToPath(new URL("../../", import.meta.url));
  const env = {
    NODE_ENV: "production",
    AUTH_SECRET: authSecret,
    MONGODB_URI: "",
    MONGODB_DB_NAME: "",
    PATH: process.env.PATH,
    SystemRoot: process.env.SystemRoot,
    WINDIR: process.env.WINDIR,
  };
  return spawnSync(process.execPath, ["server/index.js"], {
    cwd: projectRoot,
    env,
    encoding: "utf8",
    timeout: 15_000,
  });
}

describe("auth tokens", () => {
  test("requires a configured, non-placeholder production auth secret", () => {
    const originalSecret = process.env.AUTH_SECRET;
    try {
      delete process.env.AUTH_SECRET;
      assert.throws(() => validateAuthSecret("production"), /AUTH_SECRET is required in production/);
    } finally {
      if (originalSecret === undefined) delete process.env.AUTH_SECRET;
      else process.env.AUTH_SECRET = originalSecret;
    }
    assert.throws(
      () => validateAuthSecret("production", "short-secret"),
      /AUTH_SECRET is invalid in production/
    );
    assert.throws(
      () => validateAuthSecret("production", "replace-with-a-long-random-string"),
      /AUTH_SECRET is invalid in production/
    );
    assert.doesNotThrow(() => validateAuthSecret("production", crypto.randomBytes(32).toString("hex")));
  });

  test("keeps local development usable without a configured secret", () => {
    const originalEnvironment = process.env.NODE_ENV;
    const originalSecret = process.env.AUTH_SECRET;
    try {
      process.env.NODE_ENV = "development";
      delete process.env.AUTH_SECRET;
      assert.doesNotThrow(() => validateAuthSecret());
      const token = signToken({ role: "owner", sub: "local-restaurant" }, 60);
      assert.equal(verifyToken(token).sub, "local-restaurant");
    } finally {
      if (originalEnvironment === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = originalEnvironment;
      if (originalSecret === undefined) delete process.env.AUTH_SECRET;
      else process.env.AUTH_SECRET = originalSecret;
    }
  });

  test("production startup fails before database access when AUTH_SECRET is missing", () => {
    const result = runProductionStartup("");
    const output = `${result.stdout || ""}${result.stderr || ""}`;
    assert.equal(result.error, undefined);
    assert.equal(result.status, 1);
    assert.match(output, /AUTH_SECRET is required in production/);
    assert.doesNotMatch(output, /MONGODB_URI is required/);
  });

  test("production startup rejects an invalid AUTH_SECRET without echoing it", () => {
    const invalidSecret = "short-test-only-value";
    const result = runProductionStartup(invalidSecret);
    const output = `${result.stdout || ""}${result.stderr || ""}`;
    assert.equal(result.error, undefined);
    assert.equal(result.status, 1);
    assert.match(output, /AUTH_SECRET is invalid in production/);
    assert.equal(output.includes(invalidSecret), false);
    assert.doesNotMatch(output, /MONGODB_URI is required/);
  });

  test("accepts a token it signed", () => {
    const token = signToken({ role: "owner", sub: "restaurant-1" }, 60);
    const payload = verifyToken(token);
    assert.equal(payload.role, "owner");
    assert.equal(payload.sub, "restaurant-1");
  });

  test("signs and verifies tokens with a valid production secret", () => {
    const originalEnvironment = process.env.NODE_ENV;
    const originalSecret = process.env.AUTH_SECRET;
    try {
      process.env.NODE_ENV = "production";
      process.env.AUTH_SECRET = crypto.randomBytes(32).toString("hex");
      const token = signToken({ role: "admin", sub: "admin-1" }, 60);
      assert.equal(verifyToken(token).sub, "admin-1");
    } finally {
      if (originalEnvironment === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = originalEnvironment;
      if (originalSecret === undefined) delete process.env.AUTH_SECRET;
      else process.env.AUTH_SECRET = originalSecret;
    }
  });

  test("signing and verification use the same configured secret", () => {
    const originalSecret = process.env.AUTH_SECRET;
    try {
      const token = signToken({ role: "admin", sub: "admin-1" }, 60);
      process.env.AUTH_SECRET = "different-unit-test-secret-value";
      assert.equal(verifyToken(token), null);
    } finally {
      process.env.AUTH_SECRET = originalSecret;
    }
  });

  test("rejects a tampered token", () => {
    const token = signToken({ role: "admin", sub: "admin-1" }, 60);
    const [data, signature] = token.split(".");
    const flipped = signature.slice(0, -1) + (signature.endsWith("a") ? "b" : "a");
    assert.equal(verifyToken(`${data}.${flipped}`), null);
  });

  test("rejects malformed tokens with extra segments", () => {
    const token = signToken({ role: "admin", sub: "admin-1" }, 60);
    assert.equal(verifyToken(`${token}.extra`), null);
  });

  test("rejects an expired token", () => {
    const token = signToken({ role: "admin", sub: "admin-1" }, -10);
    assert.equal(verifyToken(token), null);
  });

  test("missing password hashes never match", async () => {
    assert.equal(await passwordMatches("anything", null), false);
    assert.equal(await passwordMatches("anything", "not-a-hash"), false);
  });
});
