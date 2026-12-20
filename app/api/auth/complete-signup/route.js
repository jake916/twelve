import { NextResponse, connection } from "next/server";
import { eq, sql } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/server";
import { ensureProfileAndPersonalSpace } from "@/lib/spaces";
import { getAdminDb, withUserDb, schema } from "@/db";
import { sendEmail, getAppUrl } from "@/lib/email/resend";
import { welcomeEmail } from "@/lib/email/templates";
import { createNotification } from "@/lib/notifications";

const { profiles } = schema;

/**
 * POST /api/auth/complete-signup
 * Called immediately after Email OTP verification on Create Account.
 * Saves the user's Name & Phone Number, ensures their Personal space exists,
 * and atomically redeems their invite code (if provided).
 */
export async function POST(request) {
  await connection();
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required" },
      { status: 401 }
    );
  }

  const body = await request.json().catch(() => ({}));
  const displayName = String(body.displayName || "").trim();
  const phoneNumber = String(body.phoneNumber || "").trim() || null;
  const inviteCode = String(body.inviteCode || "").trim();

  // Ensure profile + personal space exist first
  await ensureProfileAndPersonalSpace(user);

  // Update profile with collected name and phone number under RLS
  await withUserDb(user.id, async (tx) => {
    await tx
      .update(profiles)
      .set({
        ...(displayName ? { displayName } : {}),
        ...(phoneNumber ? { phoneNumber } : {}),
        lastActiveAt: new Date(),
      })
      .where(eq(profiles.id, user.id));
  });

  // Atomically redeem invite code if supplied
  if (inviteCode) {
    try {
      const adminDb = getAdminDb();
      await adminDb.execute(
        sql`SELECT public.redeem_invite_code(${inviteCode}, ${user.id})`
      );
    } catch (err) {
      return NextResponse.json(
        {
          ok: false,
          error: err.message || "Invite code could not be redeemed.",
        },
        { status: 400 }
      );
    }
  }

  // Send branded Welcome Email + in-app welcome notification (deduped)
  if (user.email) {
    const tpl = welcomeEmail({
      displayName: displayName || user.name || "friend",
      dashboardUrl: `${getAppUrl()}/`,
    });
    await sendEmail({
      to: user.email,
      subject: tpl.subject,
      html: tpl.html,
    });
  }

  await createNotification({
    userId: user.id,
    type: "welcome",
    title: "Welcome to Twelve!",
    body: "Start by adding your top yearly goals, daily tasks, and monthly savings principle.",
    href: "/",
    dedupeKey: `welcome:${user.id}`,
  });

  return NextResponse.json({ ok: true });
}
