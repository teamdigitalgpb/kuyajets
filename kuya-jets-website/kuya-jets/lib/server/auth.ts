import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, lt } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db, schema } from "@/db";
import { can, type Permission, type Role } from "@/lib/permissions";
import { clientIp, userAgent } from "./request";

/**
 * Session auth. The browser holds a random 256-bit token in an httpOnly cookie;
 * the database stores only its SHA-256, so a leaked database can't be used to
 * sign in. Sessions expire after SESSION_DAYS and are deleted on sign-out,
 * password change and when an account is deactivated.
 */
export const SESSION_COOKIE = "kj_session";
const SESSION_DAYS = 7;

const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: Role;
  permissions: string[];
  mustChangePassword: boolean;
};

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400_000);
  await db.insert(schema.sessions).values({
    id: hashToken(token),
    userId,
    expiresAt,
    ip: await clientIp(),
    userAgent: await userAgent(),
  });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    // Set INSECURE_COOKIES=true only when testing a production build over plain http on localhost.
    secure: process.env.NODE_ENV === "production" && process.env.INSECURE_COOKIES !== "true",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
  await db.delete(schema.sessions).where(lt(schema.sessions.expiresAt, new Date()));
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.delete(schema.sessions).where(eq(schema.sessions.id, hashToken(token)));
  jar.delete(SESSION_COOKIE);
}

export async function destroyAllSessions(userId: string) {
  await db.delete(schema.sessions).where(eq(schema.sessions.userId, userId));
}

/** The signed-in user, or null. Cached per request. */
export const getUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || token.length > 100) return null;
  const [row] = await db
    .select({
      id: schema.users.id,
      name: schema.users.name,
      email: schema.users.email,
      role: schema.users.role,
      permissions: schema.users.permissions,
      active: schema.users.active,
      mustChangePassword: schema.users.mustChangePassword,
    })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.users.id, schema.sessions.userId))
    .where(and(eq(schema.sessions.id, hashToken(token)), gt(schema.sessions.expiresAt, new Date())));
  if (!row || !row.active) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    permissions: row.permissions,
    mustChangePassword: row.mustChangePassword,
  };
});

/**
 * For admin pages: returns the user or redirects to the sign-in page.
 * With a permission, users without it are sent to the overview with a notice.
 */
export async function requireUser(permission?: Permission): Promise<SessionUser> {
  const user = await getUser();
  if (!user) redirect("/admin/login");
  if (permission && !can(user, permission)) redirect("/admin?denied=1");
  return user;
}

export class AuthError extends Error {}

/** For server actions: throws AuthError, which run() turns into a message. */
export async function authorize(permission?: Permission): Promise<SessionUser> {
  const user = await getUser();
  if (!user) throw new AuthError("Your session has ended. Sign in again.");
  if (permission && !can(user, permission)) throw new AuthError("You don't have permission to do that.");
  return user;
}
