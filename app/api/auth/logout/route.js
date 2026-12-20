import { NextResponse, connection } from "next/server";
import { cookies } from "next/headers";
import { getAuth, isNeonAuthConfigured } from "@/lib/auth/server";
import { getAdminAuthState, clearAdminVerifiedCookie } from "@/lib/admin/auth";
import { getAdminDb, schema } from "@/db";

const { adminActions } = schema;

const AUTH_COOKIE_PATTERN =
  /(session|token|jwt|auth|neon|better-auth|twelve_admin)/i;

/**
 * POST /api/auth/logout
 * Full server-side logout:
 * 1. Logs admin_sign_out if an admin session is active
 * 2. Revokes the Neon Auth server session (if any)
 * 3. Explicitly clears twelve_admin_2fa and expires ALL auth/session/JWT cookies
 */
export async function POST() {
  await connection();

  // 1. Audit log admin sign-out if applicable
  try {
    const adminState = await getAdminAuthState();
    if (adminState?.user && adminState?.adminRole) {
      const db = getAdminDb();
      await db.insert(adminActions).values({
        adminId: adminState.user.id,
        action: "admin_sign_out",
        targetType: "admin",
        targetId: adminState.user.id,
        reason: "Admin signed out (full token clear)",
      });
    }
  } catch {
    // Non-blocking
  }

  // 2. Revoke Neon Auth session server-side
  if (isNeonAuthConfigured()) {
    try {
      await getAuth().signOut();
    } catch {
      // Safe if no Neon Auth session was active
    }
  }

  // 3. Clear admin cookie + every auth/session/JWT cookie on both / and /admin paths
  await clearAdminVerifiedCookie();

  const cookieStore = await cookies();
  const allCookies = cookieStore.getAll();
  const response = NextResponse.json(
    { ok: true },
    {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    }
  );

  // Always explicitly expire the admin cookie on /admin and /
  response.cookies.set("twelve_admin_2fa", "", {
    path: "/admin",
    maxAge: 0,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
  response.cookies.set("twelve_admin_2fa", "", {
    path: "/",
    maxAge: 0,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });

  for (const c of allCookies) {
    if (AUTH_COOKIE_PATTERN.test(c.name)) {
      const isSecurePrefix = c.name.startsWith("__Secure-");
      response.cookies.set(c.name, "", {
        path: "/",
        maxAge: 0,
        httpOnly: true,
        sameSite: "lax",
        secure: isSecurePrefix || process.env.NODE_ENV === "production",
      });
    }
  }

  return response;
}
