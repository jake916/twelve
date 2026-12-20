import { NextResponse } from "next/server";
import { clearAdminVerifiedCookie } from "@/lib/admin/auth";

/**
 * POST /api/auth/clear-admin-session
 * Clears any stale Twelve Admin session cookie when a user signs in
 * through the normal user login flow (/auth/sign-in).
 */
export async function POST() {
  await clearAdminVerifiedCookie();
  return NextResponse.json({ ok: true });
}
