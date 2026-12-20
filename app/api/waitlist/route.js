import { NextResponse, connection } from "next/server";
import { getAdminDb, schema } from "@/db";

const { waitlist, appSettings } = schema;

/**
 * POST /api/waitlist
 * Adds an email address to the Twelve waitlist when waitlist_enabled is true.
 */
export async function POST(request) {
  await connection();
  const body = await request.json().catch(() => ({}));
  const email = String(body.email || "")
    .trim()
    .toLowerCase();

  if (!email || !email.includes("@")) {
    return NextResponse.json(
      { error: "Please enter a valid email address." },
      { status: 400 }
    );
  }

  const db = getAdminDb();
  const rows = await db.select().from(appSettings);
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));

  if (map.waitlist_enabled === false) {
    return NextResponse.json(
      { error: "The waitlist is currently closed." },
      { status: 403 }
    );
  }

  await db
    .insert(waitlist)
    .values({ email, status: "waiting" })
    .onConflictDoNothing({ target: waitlist.email });

  return NextResponse.json({
    ok: true,
    message: "You're on the Twelve waitlist! We'll send you an invite code soon.",
  });
}
