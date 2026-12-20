import { NextResponse, connection } from "next/server";
import { getAdminAuthState, setAdminVerifiedCookie } from "@/lib/admin/auth";

/**
 * POST /admin/api/heartbeat
 * Refreshes the sliding 30-minute idle window on `twelve_admin_2fa`
 * while an admin is actively using the dashboard.
 * Scoped under /admin so the `path: "/admin"` cookie is always sent.
 */
export async function POST() {
  await connection();
  const state = await getAdminAuthState();
  if (state.status !== "ready" || !state.user?.id) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  await setAdminVerifiedCookie(state.user.id);
  return NextResponse.json({ ok: true });
}
