import dotenv from "dotenv";
import fs from "node:fs";
import path from "node:path";
import { Pool, neonConfig } from "@neondatabase/serverless";

dotenv.config({ path: ".env.local" });
dotenv.config();

if (typeof WebSocket !== "undefined") {
  neonConfig.webSocketConstructor = WebSocket;
}

const directUrl =
  process.env.DATABASE_URL_UNPOOLED ||
  process.env.DATABASE_URL_OWNER ||
  process.env.DATABASE_URL;

if (!directUrl) {
  console.error(
    "Error: Set DATABASE_URL_UNPOOLED (or DATABASE_URL) in .env.local before running db:rls."
  );
  process.exit(1);
}

const sqlFiles = [
  path.resolve(process.cwd(), "db", "rls.sql"),
  path.resolve(process.cwd(), "db", "admin-rls.sql"),
];

const pool = new Pool({ connectionString: directUrl });

try {
  for (const filePath of sqlFiles) {
    console.log(`Applying ${path.basename(filePath)}...`);
    const sqlText = fs.readFileSync(filePath, "utf8");
    await pool.query(sqlText);
  }
  console.log("All RLS policies, triggers, and admin functions applied successfully.");
} catch (err) {
  console.error("Failed to apply RLS policies:", err);
  process.exitCode = 1;
} finally {
  await pool.end();
}
