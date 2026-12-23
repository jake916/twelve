/**
 * Flutterwave v3 Standard Checkout & Verification helper.
 * Automatically activates once FLW_SECRET_KEY is configured in environment variables.
 */

export function isFlutterwaveConfigured() {
  return Boolean(process.env.FLW_SECRET_KEY && process.env.FLW_SECRET_KEY.trim());
}

export async function initializeFlutterwaveCheckout({
  txRef,
  amountNgn,
  redirectUrl,
  customer,
  title,
  description,
  meta = {},
}) {
  const secretKey = process.env.FLW_SECRET_KEY?.trim();
  if (!secretKey) {
    throw new Error("FLW_SECRET_KEY is not configured.");
  }

  const res = await fetch("https://api.flutterwave.com/v3/payments", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      tx_ref: txRef,
      amount: Number(amountNgn),
      currency: "NGN",
      redirect_url: redirectUrl,
      customer: {
        email: customer.email,
        name: customer.name || "Twelve User",
      },
      customizations: {
        title: title || "Twelve",
        description: description || "Twelve Workspace Payment",
      },
      meta: {
        app: "twelve",
        ...meta,
      },
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.status !== "success" || !data?.data?.link) {
    throw new Error(data?.message || "Could not initialize Flutterwave checkout.");
  }

  return data.data.link;
}

export async function verifyFlutterwaveTransaction(transactionId) {
  const secretKey = process.env.FLW_SECRET_KEY?.trim();
  if (!secretKey) {
    throw new Error("FLW_SECRET_KEY is not configured.");
  }

  const res = await fetch(
    `https://api.flutterwave.com/v3/transactions/${encodeURIComponent(transactionId)}/verify`,
    {
      headers: {
        Authorization: `Bearer ${secretKey}`,
      },
      cache: "no-store",
    }
  );

  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.status !== "success" || !data?.data) {
    throw new Error(data?.message || "Could not verify Flutterwave transaction.");
  }

  return data.data;
}
