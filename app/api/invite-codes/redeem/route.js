import { NextResponse, connection } from "next/server";
import { sql, eq } from "drizzle-orm";
import { getAdminDb, schema } from "@/db";
import { getSessionUser } from "@/lib/auth/server";

const { appSettings } = schema;

/**
 * GET /api/invite-codes/redeem — returns current public signup_mode & waitlist_enabled
 */
export async function GET() {
  await connection();
  const db = getAdminDb();
  const rows = await db.select().from(appSettings);
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));

  return NextResponse.json({
    signupMode: map.signup_mode || "invite_only",
    waitlistEnabled: map.waitlist_enabled !== false,
  });
}

/**
 * POST /api/invite-codes/redeem — atomically redeems an invite code for the signed-in user
 */
export async function POST(request) {
  await connection();
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const code = String(body.code || "").trim();
  if (!code) {
    return NextResponse.json({ error: "Invite code is required" }, { status: 400 });
  }

  const db = getAdminDb();
  try {
    const res = await db.execute(
      sql`SELECT public.redeem_invite_code(${code}, ${user.id}) AS code_id`
    );
    return NextResponse.json({ ok: true, codeId: res.rows[0]?.code_id });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err.message || "Invalid or expired invite code" },
      { status: 400 }
    );
  }
}
