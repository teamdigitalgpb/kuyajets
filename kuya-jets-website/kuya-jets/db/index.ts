import "server-only";
import type { Pool } from "pg";
import { createDb, createPool } from "./client";

/**
 * One connection pool per server process. In development Next.js reloads
 * modules often, so the pool is kept on globalThis to avoid leaking connections.
 * The pool is created lazily so `next build` works without a database.
 */
const g = globalThis as unknown as { kjPool?: Pool; kjDb?: ReturnType<typeof createDb> };

function getDb() {
  if (!g.kjDb) {
    g.kjPool = createPool();
    g.kjDb = createDb(g.kjPool);
  }
  return g.kjDb;
}

export const db = new Proxy({} as ReturnType<typeof createDb>, {
  get: (_t, prop) => Reflect.get(getDb(), prop, getDb()),
});

export type { DB, Executor, Tx } from "./client";
export * as schema from "./schema";
