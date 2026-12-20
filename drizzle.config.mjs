import dotenv from "dotenv";
import { defineConfig } from "drizzle-kit";

dotenv.config({ path: ".env.local" });
dotenv.config();

export default defineConfig({
  schema: "./db/schema.js",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    // Use direct (non-pooled) connection for schema migrations per Neon best practices
    url:
      process.env.DATABASE_URL_UNPOOLED ||
      process.env.DATABASE_URL_OWNER ||
      process.env.DATABASE_URL,
  },
});
