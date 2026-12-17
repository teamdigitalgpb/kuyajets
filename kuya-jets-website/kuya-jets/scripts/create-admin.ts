/**
 * Creates the first Owner account (or resets an existing account's password).
 *
 *   npm run admin:create -- --email owner@yourstore.ph --name "Store Owner"
 *
 * You'll be asked for the password (it isn't shown or saved in your shell
 * history). Add --role admin or --role staff to create other roles, though
 * staff are normally added from Admin → Staff.
 */
import "./env";
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { parseArgs } from "node:util";
import { eq } from "drizzle-orm";
import { createDb, createPool } from "../db/client";
import { users } from "../db/schema";
import { hashPassword, passwordProblem, PASSWORD_RULES } from "../lib/server/password";

const { values } = parseArgs({
  options: { email: { type: "string" }, name: { type: "string" }, role: { type: "string", default: "owner" }, password: { type: "string" } },
});

const email = values.email?.trim().toLowerCase();
const role = values.role as "owner" | "admin" | "staff";
if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
  console.error('Usage: npm run admin:create -- --email you@example.com --name "Your Name" [--role owner|admin|staff]');
  process.exit(1);
}
if (!["owner", "admin", "staff"].includes(role)) {
  console.error("--role must be owner, admin or staff.");
  process.exit(1);
}

async function askHidden(q: string) {
  let muted = false;
  const out = new Writable({ write: (c, _e, cb) => { if (!muted) process.stdout.write(c); cb(); } });
  const rl = createInterface({ input: process.stdin, output: out, terminal: true });
  const p = new Promise<string>((res) => rl.question(q, (a) => { rl.close(); process.stdout.write("\n"); res(a); }));
  muted = true;
  return p;
}

// --password is accepted for automated setups (e.g. CI); interactive entry is safer.
const password = values.password ?? (await askHidden(`Password for ${email} (${PASSWORD_RULES}): `));
const problem = passwordProblem(password);
if (problem) {
  console.error(problem);
  process.exit(1);
}
if (!values.password && (await askHidden("Type it again: ")) !== password) {
  console.error("The passwords don't match.");
  process.exit(1);
}

const pool = createPool();
const db = createDb(pool);
try {
  const passwordHash = await hashPassword(password);
  const [existing] = await db.select().from(users).where(eq(users.email, email));
  if (existing) {
    await db.update(users).set({ passwordHash, active: true, role }).where(eq(users.id, existing.id));
    console.log(`Updated ${email}: password reset, role ${role}, account active.`);
  } else {
    await db.insert(users).values({ email, name: values.name?.trim() || email.split("@")[0]!, passwordHash, role });
    console.log(`Created ${role} account ${email}. Sign in at /admin/login.`);
  }
} finally {
  await pool.end();
}
