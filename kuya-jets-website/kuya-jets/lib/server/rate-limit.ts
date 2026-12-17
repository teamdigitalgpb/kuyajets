import "server-only";
import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "@/db";

/**
 * Fixed-window rate limiter stored in Postgres, so it works across several
 * server instances (serverless included). Keys are hashed so raw IPs and
 * emails are not kept in the table.
 *
 * @returns true when the action is allowed.
 */
export async function rateLimit(bucket: string, id: string, limit: number, windowSeconds: number) {
  const key = `${bucket}:${createHash("sha256").update(id).digest("hex").slice(0, 32)}`;
  const res = await db.execute<{ count: number }>(sql`
    insert into rate_limits (key, window_start, count)
    values (${key}, to_timestamp(floor(extract(epoch from now()) / ${windowSeconds}) * ${windowSeconds}), 1)
    on conflict (key, window_start) do update set count = rate_limits.count + 1
    returning count`);
  // Occasionally clear out old windows.
  if (Math.random() < 0.02) await db.execute(sql`delete from rate_limits where window_start < now() - interval '2 days'`);
  return Number(res.rows[0]?.count ?? 0) <= limit;
}
