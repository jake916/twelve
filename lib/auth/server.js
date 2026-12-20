import { createNeonAuth } from "@neondatabase/auth/next/server";
import { connection } from "next/server";

let authInstance;

/**
 * Lazily creates the Neon Auth server instance so importing this module
 * doesn't crash before NEON_AUTH_BASE_URL / NEON_AUTH_COOKIE_SECRET are set.
 */
export function getAuth() {
  if (!authInstance) {
    const baseUrl = process.env.NEON_AUTH_BASE_URL;
    const secret = process.env.NEON_AUTH_COOKIE_SECRET;

    if (!baseUrl || !secret || secret.length < 32) {
      throw new Error(
        "Neon Auth is not configured. Set NEON_AUTH_BASE_URL and NEON_AUTH_COOKIE_SECRET (at least 32 characters) in .env.local."
      );
    }

    authInstance = createNeonAuth({
      baseUrl,
      cookies: {
        secret,
        sessionDataTtl: 300,
      },
    });
  }
  return authInstance;
}

export function isNeonAuthConfigured() {
  const baseUrl = process.env.NEON_AUTH_BASE_URL;
  const secret = process.env.NEON_AUTH_COOKIE_SECRET;
  return Boolean(baseUrl && secret && secret.length >= 32);
}

/**
 * Returns the currently signed-in user object ({ id, email, name, image })
 * or null if unauthenticated.
 */
export async function getSessionUser() {
  if (!isNeonAuthConfigured()) {
    return null;
  }
  await connection();
  const auth = getAuth();
  const { data: session } = await auth.getSession();
  return session?.user ?? null;
}
