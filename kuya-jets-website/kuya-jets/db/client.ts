/** Database connection factory shared by the app (db/index.ts) and the CLI scripts. */
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

export function createPool(url = process.env.DATABASE_URL) {
  if (!url) throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local and fill it in.");
  return new Pool({
    connectionString: url,
    max: Number(process.env.DATABASE_POOL_MAX ?? 10),
    ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: process.env.DATABASE_SSL_STRICT !== "false" } : undefined,
  });
}

export function createDb(pool: Pool) {
  return drizzle(pool, { schema, casing: "snake_case" });
}

export type DB = ReturnType<typeof createDb>;
/** A transaction handle, as passed to db.transaction(async (tx) => …). */
export type Tx = Parameters<Parameters<DB["transaction"]>[0]>[0];
/** Either the db itself or a transaction: functions that accept this can join a caller's transaction. */
export type Executor = DB | Tx;
