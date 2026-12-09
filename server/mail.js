const MAX_ERROR_BODY_LENGTH = 4096;
const MAX_DIAGNOSTIC_LENGTH = 1000;

export function missingBrevoConfig() {
  return ["BREVO_API_KEY", "BREVO_SENDER_EMAIL"].filter((name) => !process.env[name]?.trim());
}

function sanitizeDiagnostic(value, secrets = []) {
  let text = String(value ?? "");
  for (const secret of secrets) {
    if (secret) text = text.split(secret).join("[redacted]");
  }
  return text
    .replace(/https?:\/\/[^\s"'<>]+/gi, "[redacted URL]")
    .replace(/\b[a-f0-9]{64}\b/gi, "[redacted token]")
    .replace(/\b(api[-_ ]?key|authorization|password|reset[-_ ]?token|token|secret)\b\s*[:=]\s*["']?[^,\s}"']+/gi, "$1=[redacted]")
    .slice(0, MAX_DIAGNOSTIC_LENGTH);
}

async function safeErrorBody(response, secrets) {
  let body;
  try {
    body = (await response.text()).slice(0, MAX_ERROR_BODY_LENGTH);
  } catch {
    return "Could not read Brevo error response body.";
  }
  if (!body) return "Brevo returned an empty error response body.";

  try {
    const parsed = JSON.parse(body);
    const details = {};
    for (const field of ["code", "message"]) {
      if (typeof parsed?.[field] === "string") {
        details[field] = sanitizeDiagnostic(parsed[field], secrets);
      }
    }
    return Object.keys(details).length
      ? details
      : { body: sanitizeDiagnostic(body, secrets) };
  } catch {
    return { body: sanitizeDiagnostic(body, secrets) };
  }
}

function networkErrorDetails(error, secrets) {
  const name = /^[A-Za-z][A-Za-z0-9_]{0,39}$/.test(error?.name || "")
    ? error.name
    : "NetworkError";
  const code = /^[A-Za-z0-9_-]{1,40}$/.test(error?.cause?.code || error?.code || "")
    ? error.cause?.code || error.code
    : undefined;
  const message = sanitizeDiagnostic(
    error?.cause?.message || error?.message || "Email request failed before receiving a response.",
    secrets
  );
  return { name, ...(code ? { code } : {}), message };
}

export async function sendBrevoEmail({ to, subject, html }) {
  const missingConfig = missingBrevoConfig();
  if (missingConfig.length) {
    return { success: false, missingConfig };
  }

  const apiKey = process.env.BREVO_API_KEY.trim();
  const senderEmail = process.env.BREVO_SENDER_EMAIL.trim();
  const senderName = process.env.BREVO_SENDER_NAME?.trim() || "MenuNova";
  const diagnosticSecrets = [apiKey, html.match(/https?:\/\/[^\s"'<>]+/i)?.[0]];

  try {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": apiKey,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        sender: { email: senderEmail, name: senderName },
        to: [{ email: to }],
        subject,
        htmlContent: html,
      }),
    });

    if (!res.ok) {
      return {
        success: false,
        status: res.status,
        error: await safeErrorBody(res, diagnosticSecrets),
      };
    }
    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: networkErrorDetails(error, diagnosticSecrets),
    };
  }
}
