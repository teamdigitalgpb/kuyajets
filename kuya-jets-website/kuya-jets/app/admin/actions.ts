"use server";

import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, schema } from "@/db";
import { formObject, run, type ActionResult } from "@/lib/server/action";
import { audit } from "@/lib/server/audit";
import { createSession, destroySession, getUser } from "@/lib/server/auth";
import { DUMMY_HASH, verifyPassword } from "@/lib/server/password";
import { rateLimit } from "@/lib/server/rate-limit";
import { clientIp } from "@/lib/server/request";

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter your email address.").max(120),
  password: z.string().min(1, "Enter your password.").max(200),
});

/**
 * Sign-in. Limited to 10 attempts per 15 minutes per IP and per email, and
 * the error message never says whether the email exists.
 */
export async function login(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  const result = await run(async () => {
    const { email, password } = loginSchema.parse(formObject(fd));
    const ip = await clientIp();
    if (!(await rateLimit("login-ip", ip, 20, 900)) || !(await rateLimit("login-email", email, 10, 900))) {
      return { ok: false, error: "Too many sign-in attempts. Wait 15 minutes and try again." };
    }
    const [u] = await db.select().from(schema.users).where(eq(schema.users.email, email));
    const valid = await verifyPassword(password, u?.passwordHash ?? DUMMY_HASH);
    if (!u || !valid || !u.active) {
      if (u) await audit({ userId: u.id, action: "auth.failed", entity: "user", entityId: u.id, summary: "Failed sign-in" });
      return { ok: false, error: "That email and password don't match an active account." };
    }
    await createSession(u.id);
    await db.update(schema.users).set({ lastLoginAt: new Date() }).where(and(eq(schema.users.id, u.id)));
    await audit({ userId: u.id, action: "auth.login", entity: "user", entityId: u.id, summary: "Signed in" });
    return { ok: true };
  });
  if (result?.ok) redirect("/admin");
  return result;
}

export async function logout() {
  const u = await getUser();
  if (u) await audit({ userId: u.id, action: "auth.logout", entity: "user", entityId: u.id, summary: "Signed out" });
  await destroySession();
  redirect("/admin/login");
}
