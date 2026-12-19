"use server";

import { randomBytes } from "node:crypto";
import { and, eq, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import { STAFF_GRANTABLE } from "@/lib/permissions";
import { formObject, run, UserError, type ActionResult } from "@/lib/server/action";
import { audit } from "@/lib/server/audit";
import { authorize, destroyAllSessions } from "@/lib/server/auth";
import { hashPassword } from "@/lib/server/password";

const U = schema.users;

/** A readable temporary password, e.g. "kj-7fq2-mx9d-p4tw". The person must change it after signing in. */
function tempPassword() {
  const a = "abcdefghjkmnpqrstuvwxyz23456789";
  const b = randomBytes(12);
  const s = [...b].map((x) => a[x % a.length]).join("");
  return `kj-${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8, 12)}`;
}

const permsFrom = (raw: unknown) => ([] as unknown[]).concat(raw ?? []).filter((p): p is string => typeof p === "string" && (STAFF_GRANTABLE as string[]).includes(p));

async function ensureAnotherOwner(exceptId: string) {
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(U).where(and(eq(U.role, "owner"), eq(U.active, true), ne(U.id, exceptId)));
  if (n === 0) throw new UserError("There must always be at least one active Owner account.");
}

export async function createStaff(_prev: ActionResult<{ password: string }>, fd: FormData): Promise<ActionResult<{ password: string }>> {
  return run(async () => {
    const me = await authorize("staff.manage");
    const raw = formObject(fd);
    const d = z
      .object({
        name: z.string().trim().min(2, "Enter a name.").max(80),
        email: z.string().trim().toLowerCase().email("Enter a valid email.").max(120),
        role: z.enum(["owner", "admin", "staff"]),
      })
      .parse(raw);
    const password = tempPassword();
    const [u] = await db
      .insert(U)
      .values({ ...d, permissions: d.role === "staff" ? permsFrom(raw.permissions) : [], passwordHash: await hashPassword(password), mustChangePassword: true })
      .returning({ id: U.id });
    await audit({ userId: me.id, action: "staff.create", entity: "user", entityId: u!.id, summary: `Created ${d.role} account for ${d.name} (${d.email})` });
    revalidatePath("/admin/staff");
    return { ok: true, message: "Account created.", data: { password } };
  });
}

export async function updateStaff(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const me = await authorize("staff.manage");
    const raw = formObject(fd);
    const d = z
      .object({ id: z.uuid(), name: z.string().trim().min(2).max(80), role: z.enum(["owner", "admin", "staff"]), active: z.literal("on").optional().transform((v) => v === "on") })
      .parse(raw);
    const [before] = await db.select().from(U).where(eq(U.id, d.id));
    if (!before) throw new UserError("Account not found.");
    if (d.id === me.id && (d.role !== before.role || !d.active)) throw new UserError("You can't change your own role or deactivate yourself. Ask another Owner.");
    if (before.role === "owner" && (d.role !== "owner" || !d.active)) await ensureAnotherOwner(d.id);
    await db.update(U).set({ name: d.name, role: d.role, active: d.active, permissions: d.role === "staff" ? permsFrom(raw.permissions) : [] }).where(eq(U.id, d.id));
    if (!d.active || d.role !== before.role) await destroyAllSessions(d.id); // signs them out everywhere
    await audit({
      userId: me.id, action: "staff.update", entity: "user", entityId: d.id,
      summary: `Updated ${d.name}: ${d.role}${d.active ? "" : ", deactivated"}`,
      details: { role: [before.role, d.role], active: [before.active, d.active], permissions: [before.permissions, permsFrom(raw.permissions)] },
    });
    revalidatePath("/admin/staff");
    return { ok: true, message: "Account saved." };
  });
}

export async function resetStaffPassword(_prev: ActionResult<{ password: string }>, fd: FormData): Promise<ActionResult<{ password: string }>> {
  return run(async () => {
    const me = await authorize("staff.manage");
    const id = z.uuid().parse(fd.get("id"));
    const password = tempPassword();
    const [u] = await db.update(U).set({ passwordHash: await hashPassword(password), mustChangePassword: true }).where(eq(U.id, id)).returning({ name: U.name });
    if (!u) throw new UserError("Account not found.");
    await destroyAllSessions(id);
    await audit({ userId: me.id, action: "staff.reset_password", entity: "user", entityId: id, summary: `Reset password for ${u.name}` });
    return { ok: true, message: "Password reset.", data: { password } };
  });
}
