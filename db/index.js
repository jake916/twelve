import { Pool, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import { sql } from "drizzle-orm";
import * as schema from "./schema.js";

// Enable WebSocket pooling in Node.js environments when needed
if (typeof WebSocket !== "undefined") {
  neonConfig.webSocketConstructor = WebSocket;
}

let appPool;

function getAppPool() {
  if (!appPool) {
    const connectionString =
      process.env.DATABASE_URL_APP || process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error(
        "Missing DATABASE_URL_APP (or DATABASE_URL) environment variable."
      );
    }
    appPool = new Pool({ connectionString });
  }
  return appPool;
}

/**
 * Execute a Drizzle callback inside a transaction scoped to a specific
 * authenticated user. Sets the local Postgres role to `authenticated` and
 * populates JWT claims so `auth.user_id()` and all RLS policies apply.
 *
 * Never use the owner connection for user requests.
 */
export async function withUserDb(userId, callback) {
  if (!userId) {
    throw new Error("withUserDb requires a valid authenticated userId.");
  }

  const db = drizzle(getAppPool(), { schema });
  const claimsJson = JSON.stringify({ sub: userId });

  return db.transaction(async (tx) => {
    await tx.execute(sql`SET LOCAL ROLE authenticated`);
    await tx.execute(
      sql`SELECT set_config('request.jwt.claim.sub', ${userId}, true), set_config('request.jwt.claims', ${claimsJson}, true)`
    );
    return callback(tx);
  });
}

/**
 * Server-side DB handle for verified Twelve Admin operations ONLY.
 * Privacy rule: Admin queries must ONLY read metadata/admin tables or
 * privacy-safe aggregate SQL functions — NEVER user content tables
 * (goals, goal_steps, plan_items, money_goals, contributions, finance_profile, checkins).
 */
export function getAdminDb() {
  return drizzle(getAppPool(), { schema });
}

export { schema };
