import { NextResponse, connection } from "next/server";
import { eq } from "drizzle-orm";
import { getAdminDb, schema } from "@/db";
import { verifyFlutterwaveTransaction } from "@/lib/billing/flutterwave";
import { fulfillPaymentTransaction } from "@/lib/billing/fulfill";

const { paymentTransactions } = schema;

/**
 * POST /api/webhooks/flutterwave
 * Verifies FLW_WEBHOOK_HASH, ignores non-Twelve events safely, verifies with Flutterwave,
 * and fulfills credits or group space subscriptions idempotently.
 */
export async function POST(request) {
  await connection();
  const expectedHash = process.env.FLW_WEBHOOK_HASH?.trim();
  const signature = request.headers.get("verif-hash");

  if (!expectedHash || signature !== expectedHash) {
    return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
  }

  const payload = await request.json().catch(() => ({}));
  const data = payload?.data || {};
  const txRef = String(data.tx_ref || "").trim();
  const flwId = data.id ? String(data.id) : null;

  // Safely ignore events from other products if sharing a Flutterwave account
  if (!txRef.startsWith("TWELVE_") || !flwId) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  const db = getAdminDb();
  const [txRow] = await db
    .select()
    .from(paymentTransactions)
    .where(eq(paymentTransactions.txRef, txRef))
    .limit(1);

  if (!txRow) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  try {
    const flwData = await verifyFlutterwaveTransaction(flwId);
    if (
      String(flwData.status || "").toLowerCase() === "successful" &&
      Number(flwData.amount) >= Number(txRow.amountNgn) &&
      String(flwData.currency || "").toUpperCase() === "NGN" &&
      String(flwData.tx_ref || "") === txRef
    ) {
      await fulfillPaymentTransaction(txRef, flwId);
    }
  } catch {
    // Acknowledge to avoid infinite retries on transient errors; redirect verify also covers it
  }

  return NextResponse.json({ ok: true });
}
