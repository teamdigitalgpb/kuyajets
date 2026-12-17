/**
 * Applies pending migrations from db/migrations. Safe to run on every deploy:
 * already-applied migrations are skipped. Never edit a migration that has
 * already run in production; add a new one with `npm run db:generate`.
 */
import "./env";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { createDb, createPool } from "../db/client";

const pool = createPool();
try {
  await migrate(createDb(pool), { migrationsFolder: "db/migrations" });
  console.log("Database is up to date.");
} finally {
  await pool.end();
}
