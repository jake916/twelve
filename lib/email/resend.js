import { Resend } from "resend";

let resendClient = null;

function getResendClient() {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return null;
  if (!resendClient) {
    resendClient = new Resend(apiKey);
  }
  return resendClient;
}

export function getAppUrl() {
  const raw =
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.APP_URL ||
    "http://localhost:3000";
  return raw.replace(/\/+$/, "");
}

export function getFromAddress() {
  return process.env.RESEND_FROM_EMAIL || "Twelve <hello@khrien.com>";
}

/**
 * Safe Resend email wrapper. Never throws so user actions never fail on email errors.
 */
export async function sendEmail({ to, subject, html, text }) {
  const client = getResendClient();
  if (!client) {
    console.warn("[Twelve Email] RESEND_API_KEY not configured — skipped:", subject);
    return { ok: false, error: "RESEND_API_KEY not configured" };
  }

  if (!to || !subject || !html) {
    return { ok: false, error: "Missing email fields" };
  }

  try {
    const res = await client.emails.send({
      from: getFromAddress(),
      to: Array.isArray(to) ? to : [to],
      subject,
      html,
      text: text || undefined,
    });

    if (res?.error) {
      console.error("[Twelve Email] Resend error:", res.error);
      return { ok: false, error: res.error.message || "Resend error" };
    }

    return { ok: true, id: res?.data?.id || null };
  } catch (err) {
    console.error("[Twelve Email] Send failed:", err);
    return { ok: false, error: err?.message || "Email send failed" };
  }
}
