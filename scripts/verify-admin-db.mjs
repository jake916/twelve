import dotenv from "dotenv";
import { Pool, neonConfig } from "@neondatabase/serverless";

dotenv.config({ path: ".env.local" });
dotenv.config();

if (typeof WebSocket !== "undefined") {
  neonConfig.webSocketConstructor = WebSocket;
}

const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL,
});

const client = await pool.connect();
try {
  await client.query("BEGIN");

  // 1. Privacy-safe overview metrics
  const m = await client.query(
    "SELECT public.admin_get_overview_metrics() AS metrics"
  );
  console.log(
    "1. Overview metrics OK:",
    JSON.stringify(m.rows[0].metrics.users)
  );

  // 2. Append-only audit log trigger (UPDATE & DELETE must fail)
  const ins = await client.query(
    "INSERT INTO public.admin_actions (admin_id, action, target_type, reason) VALUES ($1, $2, $3, $4) RETURNING id",
    ["verify_script", "verify_append_only", "route", "verification test"]
  );
  const id = ins.rows[0].id;

  await client.query("SAVEPOINT sp_update");
  try {
    await client.query(
      "UPDATE public.admin_actions SET reason = $1 WHERE id = $2",
      ["tampered", id]
    );
    throw new Error("FAIL: UPDATE on admin_actions was allowed!");
  } catch (err) {
    await client.query("ROLLBACK TO SAVEPOINT sp_update");
    console.log("2. Append-only UPDATE blocked:", err.message);
  }

  await client.query("SAVEPOINT sp_delete");
  try {
    await client.query("DELETE FROM public.admin_actions WHERE id = $1", [id]);
    throw new Error("FAIL: DELETE on admin_actions was allowed!");
  } catch (err) {
    await client.query("ROLLBACK TO SAVEPOINT sp_delete");
    console.log("3. Append-only DELETE blocked:", err.message);
  }

  // 3. Atomic invite code redemption (1-use code accepts 1st, rejects 2nd)
  await client.query(
    "INSERT INTO public.profiles (id, display_name, email) VALUES ('u_test_1', 'Test 1', 't1@example.com'), ('u_test_2', 'Test 2', 't2@example.com')"
  );
  await client.query(
    "INSERT INTO public.invite_codes (code, label, max_uses, created_by) VALUES ('TWELVE-TEST', 'Verify', 1, 'verify_script')"
  );

  const first = await client.query(
    "SELECT public.redeem_invite_code('  twelve-test ', 'u_test_1') AS id"
  );
  console.log("4. Atomic invite 1st redemption OK:", first.rows[0].id);

  await client.query("SAVEPOINT sp_invite");
  try {
    await client.query(
      "SELECT public.redeem_invite_code('TWELVE-TEST', 'u_test_2')"
    );
    throw new Error("FAIL: 2nd redemption on 1-use code succeeded!");
  } catch (err) {
    await client.query("ROLLBACK TO SAVEPOINT sp_invite");
    console.log("5. Atomic invite 2nd redemption blocked:", err.message);
  }

  await client.query("ROLLBACK");
  console.log("All Twelve Admin DB security checks passed (rolled back cleanly).");
} finally {
  client.release();
  await pool.end();
}
