import crypto from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { eq } from "drizzle-orm";
import { getAdminDb, schema } from "@/db";
import { hasCapability } from "./permissions";

const { adminRoles, adminActions, profiles } = schema;

const ADMIN_SESSION_COOKIE = "twelve_admin_2fa";
const IDLE_TIMEOUT_MS = 2 * 60 * 60 * 1000; // 2-hour sliding idle window

function getSigningSecret() {
  return (
    process.env.NEON_AUTH_COOKIE_SECRET || "twelve-dev-fallback-secret-32-chars"
  );
}

function signToken(payloadObj) {
  const payload = Buffer.from(JSON.stringify(payloadObj)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

function verifyToken(token) {
  if (!token || !token.includes(".")) return null;
  const [payload, sig] = token.split(".");
  const expected = crypto
    .createHmac("sha256", getSigningSecret())
    .update(payload)
    .digest("base64url");
  if (
    sig.length !== expected.length ||
    !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))
  ) {
    return null;
  }
  try {
    return JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return null;
  }
}

export async function setAdminVerifiedCookie(userId) {
  const cookieStore = await cookies();
  const now = Date.now();
  const value = signToken({ uid: userId, iat: now, lastActive: now });
  // Clear any legacy /admin-scoped duplicate first so only one clean cookie exists
  cookieStore.set(ADMIN_SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/admin",
    maxAge: 0,
  });
  cookieStore.set(ADMIN_SESSION_COOKIE, value, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
}

export async function clearAdminVerifiedCookie() {
  const cookieStore = await cookies();
  cookieStore.delete({ name: ADMIN_SESSION_COOKIE, path: "/admin" });
  cookieStore.delete({ name: ADMIN_SESSION_COOKIE, path: "/" });
}

/**
 * Logs an unauthorized access attempt to /admin in admin_actions.
 */
export async function logUnauthorizedAdminAttempt(actor, pathLabel = "/admin", reason = null) {
  try {
    const db = getAdminDb();
    await db.insert(adminActions).values({
      adminId: actor || "anonymous",
      action: "unauthorized_admin_access",
      targetType: "route",
      targetId: pathLabel,
      reason: reason || "Non-admin user attempted to access Twelve Admin",
    });
  } catch {
    // Non-blocking audit log fallback
  }
}

/**
 * Standalone admin session check (Email + TOTP authenticator flow).
 * Verifies the signed cookie, 30-min idle timeout, and live active admin_roles row.
 */
export async function getAdminAuthState() {
  await connection();
  const cookieStore = await cookies();
  const allCookies = cookieStore.getAll(ADMIN_SESSION_COOKIE);
  let parsed = null;
  for (const c of allCookies) {
    const candidate = verifyToken(c.value);
    if (candidate && candidate.uid) {
      parsed = candidate;
      break;
    }
  }

  if (!parsed || !parsed.uid) {
    return { status: "unauthenticated", user: null, profile: null, adminRole: null };
  }

  if (Date.now() - Number(parsed.lastActive || 0) > IDLE_TIMEOUT_MS) {
    return { status: "unauthenticated", user: null, profile: null, adminRole: null };
  }

  const db = getAdminDb();
  const [roleRow] = await db
    .select()
    .from(adminRoles)
    .where(eq(adminRoles.userId, parsed.uid))
    .limit(1);

  if (!roleRow || !roleRow.active) {
    return { status: "forbidden", user: { id: parsed.uid }, profile: null, adminRole: null };
  }

  const [profile] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.id, parsed.uid))
    .limit(1);

  const safeProfile = profile || {
    id: parsed.uid,
    displayName: "Admin",
    email: null,
  };

  return {
    status: "ready",
    user: {
      id: parsed.uid,
      email: safeProfile.email,
      name: safeProfile.displayName,
    },
    profile: safeProfile,
    adminRole: roleRow,
  };
}

/**
 * Server-side guard for every /admin page and Server Action.
 * Enforces: valid 2FA-verified admin cookie -> active admin_role -> capability.
 */
export async function requireAdmin(
  capability = "VIEW_OVERVIEW",
  routeLabel = "/admin"
) {
  const state = await getAdminAuthState();

  if (state.status === "unauthenticated") {
    redirect(`/admin/sign-in?next=${encodeURIComponent(routeLabel)}`);
  }

  if (state.status === "forbidden") {
    await logUnauthorizedAdminAttempt(state.user?.id, routeLabel);
    redirect(`/admin/sign-in?denied=1`);
  }

  if (capability && !hasCapability(state.adminRole.role, capability)) {
    throw new Error(
      `Forbidden: ${state.adminRole.role} does not have permission (${capability}).`
    );
  }

  return {
    user: state.user,
    profile: state.profile,
    role: state.adminRole.role,
    adminRole: state.adminRole,
  };
}

/**
 * Transactional admin write helper (Section 5):
 * Checks capability, runs the narrow DB mutation, and inserts exactly one
 * append-only `admin_actions` audit record in the SAME transaction.
 */
export async function runAdminAction({
  admin,
  capability,
  action,
  targetType,
  targetId = null,
  reason = null,
  before = null,
  after = null,
  fn,
}) {
  if (!admin || !hasCapability(admin.role, capability)) {
    throw new Error("Forbidden: insufficient admin permissions.");
  }

  // Refresh sliding 30-min idle timer on every admin mutation
  try {
    await setAdminVerifiedCookie(admin.user.id);
  } catch {
    // Non-fatal if called outside mutable cookie context
  }

  const db = getAdminDb();
  return db.transaction(async (tx) => {
    const result = fn ? await fn(tx) : null;

    await tx.insert(adminActions).values({
      adminId: admin.user.id,
      action,
      targetType,
      targetId: targetId
        ? String(targetId)
        : result?.targetId
          ? String(result.targetId)
          : null,
      reason: reason ? String(reason).trim() : null,
      before: before ?? result?.before ?? null,
      after: after ?? result?.after ?? null,
    });

    return result;
  });
}
