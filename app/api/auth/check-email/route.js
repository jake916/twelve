import { NextResponse, connection } from "next/server";
import { sql } from "drizzle-orm";
import { getAdminDb, schema } from "@/db";

const { profiles, adminRoles, appSettings, inviteCodes } = schema;

const DISPOSABLE_DOMAINS = new Set([
  "mailinator.com",
  "guerrillamail.com",
  "tempmail.com",
  "10minutemail.com",
  "yopmail.com",
  "trashmail.com",
  "throwawaymail.com",
  "sharklasers.com",
]);

async function loadSignupSettings(db) {
  const rows = await db.select().from(appSettings);
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return {
    signupMode: map.signup_mode || "invite_only",
    waitlistEnabled: map.waitlist_enabled !== false,
    allowedDomains: Array.isArray(map.allowed_email_domains)
      ? map.allowed_email_domains
      : [],
    blockedDomains: Array.isArray(map.blocked_email_domains)
      ? map.blocked_email_domains
      : [],
    blockDisposable: map.block_disposable_emails !== false,
  };
}

/**
 * GET /api/auth/check-email
 * Returns live sign-up gate settings configured by Twelve Admins.
 */
export async function GET() {
  await connection();
  const db = getAdminDb();
  const cfg = await loadSignupSettings(db);
  return NextResponse.json({
    signupMode: cfg.signupMode,
    waitlistEnabled: cfg.waitlistEnabled,
  });
}

/**
 * POST /api/auth/check-email
 * Verifies email state against Postgres for both Login ("sign-in") and Create Account ("sign-up").
 */
export async function POST(request) {
  await connection();
  const body = await request.json().catch(() => ({}));
  const mode = body.mode === "sign-up" ? "sign-up" : "sign-in";
  const email = String(body.email || "")
    .trim()
    .toLowerCase();
  const inviteCode = String(body.inviteCode || "")
    .trim()
    .toUpperCase();

  if (!email || !email.includes("@")) {
    return NextResponse.json(
      { allowed: false, error: "Please enter a valid email address." },
      { status: 400 }
    );
  }

  const db = getAdminDb();

  // Check if account exists in profiles or neon_auth.user
  const [profile] = await db
    .select({
      id: profiles.id,
      userStatus: profiles.userStatus,
    })
    .from(profiles)
    .where(sql`LOWER(${profiles.email}) = ${email}`)
    .limit(1);

  let authUserId = profile?.id || null;
  let existsInAuth = Boolean(profile);
  if (!existsInAuth) {
    try {
      const authRes = await db.execute(
        sql`SELECT id FROM neon_auth."user" WHERE LOWER(email) = ${email} LIMIT 1`
      );
      if (authRes.rows.length > 0) {
        existsInAuth = true;
        authUserId = authRes.rows[0].id;
      }
    } catch {
      existsInAuth = false;
    }
  }

  // Check if this email belongs to an Admin account (admins cannot use the user login)
  let isAdminAccount = false;
  if (authUserId) {
    const [adminRow] = await db
      .select({ userId: adminRoles.userId })
      .from(adminRoles)
      .where(sql`${adminRoles.userId} = ${authUserId}`)
      .limit(1);
    isAdminAccount = Boolean(adminRow);
  }

  if (isAdminAccount) {
    return NextResponse.json(
      {
        allowed: false,
        exists: true,
        suggestSignUp: mode === "sign-in",
        error:
          mode === "sign-in"
            ? "You can't log in here with an admin email. Please create a separate user account instead."
            : "This email is registered as an admin account. Please use a different email to create a user account.",
      },
      { status: 403 }
    );
  }

  // --- LOGIN FLOW ---
  if (mode === "sign-in") {
    if (!existsInAuth) {
      return NextResponse.json({
        allowed: false,
        exists: false,
        suggestSignUp: true,
        error: "No Twelve account found with this email.",
      });
    }

    if (profile?.userStatus === "suspended") {
      return NextResponse.json(
        {
          allowed: false,
          exists: true,
          error: "This account has been suspended. Please contact support.",
        },
        { status: 403 }
      );
    }

    if (profile?.userStatus === "deleted") {
      return NextResponse.json(
        {
          allowed: false,
          exists: true,
          error:
            "This account is scheduled for deletion. Contact support to recover it.",
        },
        { status: 403 }
      );
    }

    return NextResponse.json({ allowed: true, exists: true });
  }

  // --- CREATE ACCOUNT FLOW ---
  if (existsInAuth) {
    return NextResponse.json({
      allowed: false,
      exists: true,
      suggestSignIn: true,
      error: "An account with this email already exists.",
    });
  }

  const cfg = await loadSignupSettings(db);

  if (cfg.signupMode === "closed") {
    return NextResponse.json({
      allowed: false,
      exists: false,
      signupMode: "closed",
      waitlistEnabled: cfg.waitlistEnabled,
      error: "New sign-ups are currently closed.",
    });
  }

  const domain = email.split("@")[1] || "";
  if (cfg.blockDisposable && DISPOSABLE_DOMAINS.has(domain)) {
    return NextResponse.json(
      {
        allowed: false,
        exists: false,
        error: "Disposable email addresses are not permitted.",
      },
      { status: 400 }
    );
  }
  if (cfg.blockedDomains.includes(domain)) {
    return NextResponse.json(
      {
        allowed: false,
        exists: false,
        error: "Sign-ups from this email domain are not allowed.",
      },
      { status: 400 }
    );
  }
  if (cfg.allowedDomains.length > 0 && !cfg.allowedDomains.includes(domain)) {
    return NextResponse.json(
      {
        allowed: false,
        exists: false,
        error: "Sign-ups are currently restricted to approved email domains.",
      },
      { status: 403 }
    );
  }

  if (cfg.signupMode === "invite_only") {
    if (!inviteCode) {
      return NextResponse.json(
        {
          allowed: false,
          exists: false,
          error: "An invite code is required to create an account.",
        },
        { status: 400 }
      );
    }

    const [codeRow] = await db
      .select()
      .from(inviteCodes)
      .where(
        sql`UPPER(TRIM(${inviteCodes.code})) = ${inviteCode}
            AND ${inviteCodes.status} = 'active'
            AND ${inviteCodes.usesCount} < ${inviteCodes.maxUses}
            AND (${inviteCodes.expiresAt} IS NULL OR ${inviteCodes.expiresAt} > now())`
      )
      .limit(1);

    if (!codeRow) {
      return NextResponse.json(
        {
          allowed: false,
          exists: false,
          error: "That invite code is invalid, expired, or already used.",
        },
        { status: 400 }
      );
    }
  }

  return NextResponse.json({ allowed: true, exists: false });
}
