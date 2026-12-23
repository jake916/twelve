import { NextResponse, connection } from "next/server";
import { eq } from "drizzle-orm";
import { getAdminDb, schema } from "@/db";
import { verifyFlutterwaveTransaction } from "@/lib/billing/flutterwave";
import { fulfillPaymentTransaction } from "@/lib/billing/fulfill";

const { paymentTransactions } = schema;

/**
 * GET /api/billing/verify?tx_ref=...&transaction_id=...&status=...
 * Redirect target after Flutterwave checkout. Verifies server-side with Flutterwave
 * before fulfilling credits or group seats, then redirects back to the user's space.
 */
export async function GET(request) {
  await connection();
  const { searchParams } = request.nextUrl;
  const txRef = String(searchParams.get("tx_ref") || "").trim();
  const transactionId = String(searchParams.get("transaction_id") || "").trim();
  const statusParam = String(searchParams.get("status") || "").trim();

  const origin =
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
    request.nextUrl.origin;

  if (!txRef) {
    return NextResponse.redirect(`${origin}/?billing=missing_ref`);
  }

  const db = getAdminDb();
  const [txRow] = await db
    .select()
    .from(paymentTransactions)
    .where(eq(paymentTransactions.txRef, txRef))
    .limit(1);

  if (!txRow) {
    return NextResponse.redirect(`${origin}/?billing=not_found`);
  }

  const fallbackPath =
    txRow.meta?.returnPath || (txRow.spaceId ? `/spaces/${txRow.spaceId}` : "/");

  if (statusParam === "cancelled" || !transactionId) {
    return NextResponse.redirect(`${origin}${fallbackPath}?billing=cancelled`);
  }

  try {
    const flwData = await verifyFlutterwaveTransaction(transactionId);

    const amountOk = Number(flwData.amount) >= Number(txRow.amountNgn);
    const currencyOk = String(flwData.currency || "").toUpperCase() === "NGN";
    const refOk = String(flwData.tx_ref || "") === txRef;
    const paidOk = String(flwData.status || "").toLowerCase() === "successful";

    if (!amountOk || !currencyOk || !refOk || !paidOk) {
      await db
        .update(paymentTransactions)
        .set({ status: "failed", flwTransactionId: transactionId })
        .where(eq(paymentTransactions.id, txRow.id));
      return NextResponse.redirect(`${origin}${fallbackPath}?billing=failed`);
    }

    const result = await fulfillPaymentTransaction(txRef, transactionId);
    const destPath =
      result.kind === "group_create" && result.spaceId
        ? `/spaces/${result.spaceId}`
        : fallbackPath;

    return NextResponse.redirect(`${origin}${destPath}?billing=success`);
  } catch {
    return NextResponse.redirect(`${origin}${fallbackPath}?billing=verify_error`);
  }
}
