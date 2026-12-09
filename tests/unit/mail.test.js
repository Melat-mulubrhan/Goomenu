import assert from "node:assert/strict";
import { afterEach, describe, test } from "node:test";

const { sendBrevoEmail } = await import("../../server/mail.js");

const originalFetch = globalThis.fetch;
const originalApiKey = process.env.BREVO_API_KEY;
const originalSenderEmail = process.env.BREVO_SENDER_EMAIL;
const testApiKey = "mail-test-api-key";
const resetToken = "a".repeat(64);

afterEach(() => {
  globalThis.fetch = originalFetch;
  if (originalApiKey === undefined) delete process.env.BREVO_API_KEY;
  else process.env.BREVO_API_KEY = originalApiKey;
  if (originalSenderEmail === undefined) delete process.env.BREVO_SENDER_EMAIL;
  else process.env.BREVO_SENDER_EMAIL = originalSenderEmail;
});

function configureMail(fetchImplementation) {
  process.env.BREVO_API_KEY = testApiKey;
  process.env.BREVO_SENDER_EMAIL = "noreply@example.com";
  globalThis.fetch = fetchImplementation;
}

describe("Brevo email diagnostics", () => {
  test("returns sanitized provider status and error details", async () => {
    configureMail(async () => new Response(JSON.stringify({
      code: "invalid_parameter",
      message: `Rejected ${testApiKey}; token ${resetToken}; https://example.test/reset-password/${resetToken}`,
    }), { status: 401 }));

    const result = await sendBrevoEmail({
      to: "admin@example.com",
      subject: "Reset password",
      html: `<a href="https://example.test/reset-password/${resetToken}">Reset</a>`,
    });

    assert.equal(result.success, false);
    assert.equal(result.status, 401);
    assert.equal(result.error.code, "invalid_parameter");
    assert.match(result.error.message, /Rejected/);
    assert.doesNotMatch(JSON.stringify(result), new RegExp(testApiKey));
    assert.doesNotMatch(JSON.stringify(result), new RegExp(resetToken));
    assert.doesNotMatch(JSON.stringify(result), /https:\/\/example\.test/);
  });

  test("returns sanitized network error name, code, and message", async () => {
    configureMail(async () => {
      const cause = Object.assign(new Error(`Unable to reach ${testApiKey} at https://example.test/reset?token=${resetToken}`), {
        code: "ECONNRESET",
      });
      throw new TypeError("fetch failed", { cause });
    });

    const result = await sendBrevoEmail({
      to: "admin@example.com",
      subject: "Reset password",
      html: `<a href="https://example.test/reset-password/${resetToken}">Reset</a>`,
    });

    assert.equal(result.success, false);
    assert.equal(result.error.name, "TypeError");
    assert.equal(result.error.code, "ECONNRESET");
    assert.match(result.error.message, /Unable to reach/);
    assert.doesNotMatch(JSON.stringify(result), new RegExp(testApiKey));
    assert.doesNotMatch(JSON.stringify(result), new RegExp(resetToken));
    assert.doesNotMatch(JSON.stringify(result), /https:\/\/example\.test/);
  });
});
