import dotenv from "dotenv";
import crypto from "node:crypto";
import { Pool, neonConfig } from "@neondatabase/serverless";

dotenv.config({ path: ".env.local" });
dotenv.config();

if (typeof WebSocket !== "undefined") {
  neonConfig.webSocketConstructor = WebSocket;
}

const targetEmail = (process.argv[2] || "").trim().toLowerCase();
if (!targetEmail) {
  console.error("Usage: npm run admin:seed -- <email>");
  process.exit(1);
}

const directUrl =
  process.env.DATABASE_URL_UNPOOLED ||
  process.env.DATABASE_URL_OWNER ||
  process.env.DATABASE_URL;

if (!directUrl) {
  console.error("Missing DATABASE_URL_UNPOOLED or DATABASE_URL in .env.local");
  process.exit(1);
}

// Generate a Base32 TOTP secret (20 bytes)
function generateBase32Secret() {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const bytes = crypto.randomBytes(20);
  let bits = 0;
  let value = 0;
  let output = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += alphabet[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += alphabet[(value << (5 - bits)) & 31];
  }
  return output;
}

const pool = new Pool({ connectionString: directUrl });

try {
  // Look up user in neon_auth.user or public.profiles
  let userId = null;
  let displayName = targetEmail.split("@")[0];

  const profileRes = await pool.query(
    "SELECT id, display_name FROM public.profiles WHERE LOWER(email) = $1 LIMIT 1",
    [targetEmail]
  );

  if (profileRes.rows.length > 0) {
    userId = profileRes.rows[0].id;
    displayName = profileRes.rows[0].display_name;
  } else {
    // Fallback: check neon_auth.user table created by Neon Managed Better Auth
    try {
      const authRes = await pool.query(
        'SELECT id, name FROM neon_auth."user" WHERE LOWER(email) = $1 LIMIT 1',
        [targetEmail]
      );
      if (authRes.rows.length > 0) {
        userId = authRes.rows[0].id;
        displayName = authRes.rows[0].name || displayName;
      }
    } catch {
      // neon_auth.user may not exist yet if nobody has signed up
    }
  }

  if (!userId) {
    userId = `admin_${crypto.randomUUID()}`;
    console.log(
      `Creating new admin profile for ${targetEmail} (${userId})...`
    );
  }

  // Ensure profile exists
  await pool.query(
    `INSERT INTO public.profiles (id, display_name, email, onboarded)
     VALUES ($1, $2, $3, true)
     ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email`,
    [userId, displayName, targetEmail]
  );

  const totpSecret = generateBase32Secret();

  await pool.query(
    `INSERT INTO public.admin_roles (user_id, role, active, totp_secret, two_factor_enabled, created_by)
     VALUES ($1, 'super_admin', true, $2, false, 'cli_seed')
     ON CONFLICT (user_id) DO UPDATE
     SET role = 'super_admin', active = true`,
    [userId, totpSecret]
  );

  await pool.query(
    `INSERT INTO public.admin_actions (admin_id, action, target_type, target_id, reason, after)
     VALUES ('cli_seed', 'seed_super_admin', 'admin', $1, 'One-time initial super admin setup', $2::jsonb)`,
    [userId, JSON.stringify({ role: "super_admin", email: targetEmail })]
  );

  console.log(`Promoted ${targetEmail} (${userId}) to super_admin!`);
  console.log(
    `Next: Visit /admin/sign-in to finish 2FA setup with your authenticator app.`
  );
} catch (err) {
  console.error("Failed to seed super admin:", err);
  process.exitCode = 1;
} finally {
  await pool.end();
}
