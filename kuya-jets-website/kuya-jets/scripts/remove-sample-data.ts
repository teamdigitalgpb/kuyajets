/**
 * Removes the development sample data so the database is ready for real use.
 *
 *   npm run db:remove-sample
 *
 * Deletes ALL products, categories, brands, customers, inquiries, sales, stock
 * history, notifications and the activity log, plus the sample accounts
 * (…@example.test). Keeps real staff accounts and the store settings.
 * Refuses if the database has products that aren't sample products (SKU not
 * starting with DEMO-), so it can't wipe real inventory by mistake.
 */
import "./env";
import { sql } from "drizzle-orm";
import { createDb, createPool } from "../db/client";

async function main() {
  const pool = createPool();
  const db = createDb(pool);
  try {
    const [{ real }] = (await db.execute<{ real: number }>(sql`select count(*)::int as real from products where sku not like 'DEMO-%'`)).rows;
    if (real > 0) {
      console.error(`Stopped: the database has ${real} products that are not sample data. Nothing was deleted.`);
      process.exit(1);
    }
    await db.transaction(async (tx) => {
      await tx.execute(sql`truncate products, categories, brands, customers, inquiries, sales, stock_movements, notifications, activity_logs, rate_limits restart identity cascade`);
      await tx.execute(sql`delete from users where email like '%@example.test'`);
      await tx.execute(sql`update settings set value = value || '{"demoData": false}'::jsonb where key = 'flags'`);
    });
    const [{ users }] = (await db.execute<{ users: number }>(sql`select count(*)::int as users from users`)).rows;
    console.log(`Sample data removed. ${users} real account(s) kept.${users === 0 ? ' Create the owner account next: npm run admin:create -- --email you@example.com --name "Your Name"' : ""}`);
  } finally {
    await pool.end();
  }
}
main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
