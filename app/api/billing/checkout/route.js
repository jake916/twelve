import crypto from "crypto";
import { NextResponse, connection } from "next/server";
import { eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/server";
import { getAdminDb, schema } from "@/db";
import {
  GROUP_SEAT_PRICE_NGN,
  getCreditPackById,
} from "@/lib/billing/plans";
import {
  isFlutterwaveConfigured,
  initializeFlutterwaveCheckout,
} from "@/lib/billing/flutterwave";
import { fulfillPaymentTransaction } from "@/lib/billing/fulfill";

const { profiles, spaces, invites, paymentTransactions } = schema;

function makeTxRef(prefix) {
  const rand = crypto.randomBytes(6).toString("hex").toUpperCase();
  return `TWELVE_${prefix}_${Date.now()}_${rand}`;
}

/**
 * POST /api/billing/checkout
 * Server-computes exact NGN amount, records pending transaction, and either:
 * - Returns Flutterwave Standard Checkout URL (when FLW_SECRET_KEY is set), OR
 * - Fulfills cleanly in Preview Mode (when FLW_SECRET_KEY is not yet configured).
 */
export async function POST(request) {
  await connection();
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const kind = String(body.kind || "").trim();
  const db = getAdminDb();

  const [profile] = await db
    .select({
      id: profiles.id,
      displayName: profiles.displayName,
      email: profiles.email,
    })
    .from(profiles)
    .where(eq(profiles.id, user.id))
    .limit(1);

  const customerEmail = profile?.email || user.email;
  const customerName = profile?.displayName || user.name || "Twelve User";

  let amountNgn = 0;
  let spaceId = body.spaceId ? String(body.spaceId).trim() : null;
  let title = "Twelve";
  let description = "Twelve Payment";
  let meta = {};
  let returnPath = spaceId ? `/spaces/${spaceId}` : "/";

  if (kind === "ai_credits") {
    const pack = getCreditPackById(String(body.packId || ""));
    if (!pack) {
      return NextResponse.json({ error: "Invalid credit pack." }, { status: 400 });
    }
    amountNgn = pack.priceNgn;
    title = `Twelve AI — ${pack.name}`;
    description = `${pack.credits} Twelve AI coaching credits`;
    meta = { packId: pack.id, credits: pack.credits };
    returnPath = spaceId ? `/spaces/${spaceId}` : "/";
  } else if (kind === "group_create") {
    const groupName = String(body.groupName || "").trim();
    if (!groupName || groupName.length < 2) {
      return NextResponse.json(
        { error: "Give your group space a name (at least 2 characters)." },
        { status: 400 }
      );
    }
    const billingMode =
      body.billingMode === "member_pays" ? "member_pays" : "admin_pays";
    const seats =
      billingMode === "admin_pays"
        ? Math.max(2, Math.min(50, Number(body.seats) || 2))
        : 1;
    amountNgn = seats * GROUP_SEAT_PRICE_NGN;
    title = `Twelve Group — ${groupName}`;
    description =
      billingMode === "admin_pays"
        ? `${seats} group seats (₦${GROUP_SEAT_PRICE_NGN.toLocaleString()}/member/mo)`
        : `Your monthly group seat (₦${GROUP_SEAT_PRICE_NGN.toLocaleString()}/mo)`;
    meta = {
      groupName,
      currency: String(body.currency || "NGN"),
      planYear: Number(body.planYear) || new Date().getFullYear(),
      billingMode,
      seats,
    };
    spaceId = null;
  } else if (kind === "group_add_seats") {
    if (!spaceId) {
      return NextResponse.json({ error: "Missing group space." }, { status: 400 });
    }
    const extraSeats = Math.max(1, Math.min(25, Number(body.extraSeats) || 1));
    amountNgn = extraSeats * GROUP_SEAT_PRICE_NGN;
    title = `Add ${extraSeats} Group Seat${extraSeats === 1 ? "" : "s"}`;
    description = `Expand paid seats for your Twelve group space`;
    meta = { extraSeats };
    returnPath = `/spaces/${spaceId}/members`;
  } else if (kind === "group_renew") {
    if (!spaceId) {
      return NextResponse.json({ error: "Missing group space." }, { status: 400 });
    }
    const [sp] = await db
      .select({ id: spaces.id, name: spaces.name, paidSeats: spaces.paidSeats })
      .from(spaces)
      .where(eq(spaces.id, spaceId))
      .limit(1);
    if (!sp) {
      return NextResponse.json({ error: "Group space not found." }, { status: 404 });
    }
    const seats = Math.max(1, Number(sp.paidSeats) || 1);
    amountNgn = seats * GROUP_SEAT_PRICE_NGN;
    title = `Renew ${sp.name}`;
    description = `Monthly renewal for ${seats} paid seat${seats === 1 ? "" : "s"}`;
    meta = { seats };
    returnPath = `/spaces/${spaceId}`;
  } else if (kind === "member_join") {
    const token = String(body.inviteToken || "").trim();
    if (!token) {
      return NextResponse.json({ error: "Missing invite token." }, { status: 400 });
    }
    const [inv] = await db
      .select()
      .from(invites)
      .where(eq(invites.token, token))
      .limit(1);
    if (!inv || inv.status !== "pending") {
      return NextResponse.json({ error: "Invite is no longer valid." }, { status: 400 });
    }
    spaceId = inv.spaceId;
    amountNgn = GROUP_SEAT_PRICE_NGN;
    title = "Join Twelve Group Space";
    description = `Individual monthly group seat (₦${GROUP_SEAT_PRICE_NGN.toLocaleString()}/mo)`;
    meta = {
      inviteId: inv.id,
      inviteToken: token,
      role: inv.role,
      isEmailInvite: Boolean(inv.email),
    };
    returnPath = `/spaces/${inv.spaceId}`;
  } else if (kind === "member_renew") {
    if (!spaceId) {
      return NextResponse.json({ error: "Missing group space." }, { status: 400 });
    }
    amountNgn = GROUP_SEAT_PRICE_NGN;
    title = "Renew Group Membership";
    description = `Monthly individual group seat (₦${GROUP_SEAT_PRICE_NGN.toLocaleString()}/mo)`;
    meta = {};
    returnPath = `/spaces/${spaceId}`;
  } else {
    return NextResponse.json({ error: "Unsupported checkout type." }, { status: 400 });
  }

  const txRef = makeTxRef(kind.toUpperCase());
  const useFlutterwave = isFlutterwaveConfigured();

  await db.insert(paymentTransactions).values({
    txRef,
    userId: user.id,
    spaceId,
    kind,
    amountNgn,
    currency: "NGN",
    status: "pending",
    provider: useFlutterwave ? "flutterwave" : "preview",
    meta: { ...meta, returnPath },
  });

  if (!useFlutterwave) {
    // Preview mode until FLW_SECRET_KEY is added: fulfill immediately so UI can be tested end-to-end
    const result = await fulfillPaymentTransaction(txRef, `PREVIEW_${Date.now()}`);
    return NextResponse.json({
      ok: true,
      preview: true,
      txRef,
      amountNgn,
      ...result,
    });
  }

  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
    request.nextUrl.origin;
  const redirectUrl = `${appUrl}/api/billing/verify?tx_ref=${encodeURIComponent(txRef)}`;

  try {
    const checkoutUrl = await initializeFlutterwaveCheckout({
      txRef,
      amountNgn,
      redirectUrl,
      customer: { email: customerEmail, name: customerName },
      title,
      description,
      meta: { kind, userId: user.id, spaceId: spaceId || "" },
    });

    return NextResponse.json({
      ok: true,
      preview: false,
      txRef,
      checkoutUrl,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || "Could not start Flutterwave checkout." },
      { status: 502 }
    );
  }
}
