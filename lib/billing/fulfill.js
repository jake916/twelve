import { and, eq, sql } from "drizzle-orm";
import { getAdminDb, schema } from "@/db";
import { addBillingDays } from "@/lib/billing/plans";

const {
  profiles,
  spaces,
  spaceMembers,
  financeProfile,
  invites,
  activityLog,
  paymentTransactions,
} = schema;

/**
 * Idempotently fulfills a verified payment transaction (AI credits or Group Space billing).
 * Safe to call from both redirect verification and Flutterwave webhooks.
 */
export async function fulfillPaymentTransaction(txRef, flwTransactionId = null) {
  const db = getAdminDb();

  const [txRow] = await db
    .select()
    .from(paymentTransactions)
    .where(eq(paymentTransactions.txRef, txRef))
    .limit(1);

  if (!txRow) {
    throw new Error("Transaction not found.");
  }

  // Already fulfilled -> idempotent return
  if (txRow.status === "completed" && txRow.fulfilledAt) {
    return {
      alreadyFulfilled: true,
      kind: txRow.kind,
      spaceId: txRow.spaceId,
      meta: txRow.meta || {},
    };
  }

  const meta = txRow.meta && typeof txRow.meta === "object" ? txRow.meta : {};
  let resultingSpaceId = txRow.spaceId || null;
  let newBalance = null;

  if (txRow.kind === "ai_credits") {
    const creditsToAdd = Math.max(0, Number(meta.credits) || 0);
    const [updatedProfile] = await db
      .update(profiles)
      .set({
        aiCredits: sql`${profiles.aiCredits} + ${creditsToAdd}`,
      })
      .where(eq(profiles.id, txRow.userId))
      .returning({ aiCredits: profiles.aiCredits });
    newBalance = updatedProfile?.aiCredits ?? null;
  } else if (txRow.kind === "group_create") {
    const name = String(meta.groupName || "Group Space").trim().slice(0, 60);
    const currency = String(meta.currency || "NGN");
    const planYear = Number(meta.planYear) || new Date().getFullYear();
    const billingMode =
      meta.billingMode === "member_pays" ? "member_pays" : "admin_pays";
    const paidSeats =
      billingMode === "admin_pays"
        ? Math.max(1, Math.min(50, Number(meta.seats) || 2))
        : 1;
    const expiresAt = addBillingDays(null);

    const [createdSpace] = await db
      .insert(spaces)
      .values({
        name,
        type: "group",
        ownerId: txRow.userId,
        planYear,
        currency,
        billingMode,
        paidSeats,
        billingExpiresAt: billingMode === "admin_pays" ? expiresAt : null,
      })
      .returning({ id: spaces.id });

    resultingSpaceId = createdSpace.id;

    await db.insert(spaceMembers).values({
      spaceId: createdSpace.id,
      userId: txRow.userId,
      role: "owner",
      paidUntil: billingMode === "member_pays" ? expiresAt : null,
    });

    await db.insert(financeProfile).values({
      spaceId: createdSpace.id,
      monthlyIncome: "0",
      monthlyFixedExpenses: "0",
    });

    await db.insert(activityLog).values({
      spaceId: createdSpace.id,
      userId: txRow.userId,
      action: "group_space_created",
      entity: "space",
      meta: { billingMode, paidSeats, txRef },
    });
  } else if (txRow.kind === "group_add_seats" && txRow.spaceId) {
    const extraSeats = Math.max(1, Math.min(50, Number(meta.extraSeats) || 1));
    await db
      .update(spaces)
      .set({
        paidSeats: sql`${spaces.paidSeats} + ${extraSeats}`,
      })
      .where(eq(spaces.id, txRow.spaceId));
  } else if (txRow.kind === "group_renew" && txRow.spaceId) {
    const [sp] = await db
      .select({ billingExpiresAt: spaces.billingExpiresAt })
      .from(spaces)
      .where(eq(spaces.id, txRow.spaceId))
      .limit(1);
    const nextExpiry = addBillingDays(sp?.billingExpiresAt);
    await db
      .update(spaces)
      .set({ billingExpiresAt: nextExpiry })
      .where(eq(spaces.id, txRow.spaceId));
  } else if (txRow.kind === "member_join" && txRow.spaceId) {
    const nextExpiry = addBillingDays(null);
    const role = meta.role === "admin" ? "admin" : "member";

    await db
      .insert(spaceMembers)
      .values({
        spaceId: txRow.spaceId,
        userId: txRow.userId,
        role,
        paidUntil: nextExpiry,
      })
      .onConflictDoUpdate({
        target: [spaceMembers.spaceId, spaceMembers.userId],
        set: { paidUntil: nextExpiry },
      });

    if (meta.inviteId && meta.isEmailInvite) {
      await db
        .update(invites)
        .set({ status: "accepted" })
        .where(eq(invites.id, meta.inviteId));
    }
  } else if (txRow.kind === "member_renew" && txRow.spaceId) {
    const [member] = await db
      .select({ paidUntil: spaceMembers.paidUntil })
      .from(spaceMembers)
      .where(
        and(
          eq(spaceMembers.spaceId, txRow.spaceId),
          eq(spaceMembers.userId, txRow.userId)
        )
      )
      .limit(1);
    const nextExpiry = addBillingDays(member?.paidUntil);
    await db
      .update(spaceMembers)
      .set({ paidUntil: nextExpiry })
      .where(
        and(
          eq(spaceMembers.spaceId, txRow.spaceId),
          eq(spaceMembers.userId, txRow.userId)
        )
      );
  }

  await db
    .update(paymentTransactions)
    .set({
      status: "completed",
      flwTransactionId: flwTransactionId
        ? String(flwTransactionId)
        : txRow.flwTransactionId,
      spaceId: resultingSpaceId,
      fulfilledAt: new Date(),
    })
    .where(eq(paymentTransactions.id, txRow.id));

  return {
    alreadyFulfilled: false,
    kind: txRow.kind,
    spaceId: resultingSpaceId,
    aiCredits: newBalance,
    meta,
  };
}
