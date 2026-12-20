import { NextResponse, connection } from "next/server";
import { sql } from "drizzle-orm";
import { withUserDb } from "@/db";
import { isNeonAuthConfigured } from "@/lib/auth/server";

/**
 * Health check endpoint verifying all three Neon services wired in this app:
 * 1. Postgres (via Drizzle + RLS authenticated role)
 * 2. Neon Auth (base URL + JWKS reachability)
 * 3. Neon Functions (hello function invocation via NEON_BRANCH_ID + NEON_FUNCTION_HOST_SUFFIX)
 */
export async function GET() {
  await connection();
  const results = {
    postgres: { ok: false },
    auth: { ok: false },
    functions: { ok: false },
  };

  // 1. Postgres + RLS check
  try {
    const pgCheck = await withUserDb("health-check-user", async (tx) => {
      const res = await tx.execute(
        sql`SELECT current_user AS role, auth.user_id() AS uid, count(*)::int AS table_count FROM information_schema.tables WHERE table_schema = 'public'`
      );
      return res.rows[0];
    });
    results.postgres = {
      ok: pgCheck?.role === "authenticated" && pgCheck?.uid === "health-check-user",
      role: pgCheck?.role,
      uid: pgCheck?.uid,
      publicTables: pgCheck?.table_count,
    };
  } catch (err) {
    results.postgres = { ok: false, error: err.message };
  }

  // 2. Neon Auth check (config + JWKS endpoint)
  try {
    const configured = isNeonAuthConfigured();
    const jwksUrl = process.env.NEON_AUTH_JWKS_URL;
    if (configured && jwksUrl) {
      const res = await fetch(jwksUrl, { cache: "no-store" });
      const data = await res.json();
      results.auth = {
        ok: res.ok && Array.isArray(data?.keys),
        status: res.status,
        keyCount: Array.isArray(data?.keys) ? data.keys.length : 0,
      };
    } else {
      results.auth = { ok: false, error: "Neon Auth env vars missing" };
    }
  } catch (err) {
    results.auth = { ok: false, error: err.message };
  }

  // 3. Neon Functions check (hello function)
  try {
    const branchId = process.env.NEON_BRANCH_ID;
    const hostSuffix = process.env.NEON_FUNCTION_HOST_SUFFIX;
    if (branchId && hostSuffix) {
      const normalizedSuffix = hostSuffix.startsWith(".")
        ? hostSuffix
        : `.${hostSuffix}`;
      const fnUrl = `https://${branchId}-hello${normalizedSuffix}/`;
      const res = await fetch(fnUrl, { cache: "no-store" });
      const text = await res.text();
      results.functions = {
        ok: res.ok,
        status: res.status,
        url: fnUrl,
        body: text,
      };
    } else {
      results.functions = {
        ok: false,
        error: "NEON_BRANCH_ID or NEON_FUNCTION_HOST_SUFFIX missing",
      };
    }
  } catch (err) {
    results.functions = { ok: false, error: err.message };
  }

  const allOk =
    results.postgres.ok && results.auth.ok && results.functions.ok;

  return NextResponse.json(
    { ok: allOk, services: results },
    { status: allOk ? 200 : 503 }
  );
}
