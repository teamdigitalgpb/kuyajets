"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import type { NotifyPrefs } from "@/db/schema";
import { formObject, run, UserError, type ActionResult } from "@/lib/server/action";
import { audit } from "@/lib/server/audit";
import { authorize, createSession, destroyAllSessions } from "@/lib/server/auth";
import { NOTIFICATION_TYPES, type NotificationType } from "@/lib/server/notifications";
import { hashPassword, passwordProblem, verifyPassword } from "@/lib/server/password";
import { rateLimit } from "@/lib/server/rate-limit";
import { getSetting, saveSetting } from "@/lib/server/settings";

const lines = (v: unknown) =>
  String(v ?? "")
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);

const url = z
  .string()
  .trim()
  .max(300)
  .refine((v) => v === "" || /^https:\/\/[^\s]+$/i.test(v), "Use a full link that starts with https://");

/* ───────── My account ───────── */

const bad = (fieldErrors: Record<string, string>): ActionResult => ({ ok: false, error: "Check the form.", fieldErrors });

export async function changePassword(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const me = await authorize();
    if (!(await rateLimit("pw-change", me.id, 10, 900))) throw new UserError("Too many attempts. Wait 15 minutes and try again.");
    const d = z
      .object({ current: z.string().min(1, "Enter your current password.").max(200), next: z.string().max(200), confirm: z.string().max(200) })
      .parse(formObject(fd));
    const [u] = await db.select({ hash: schema.users.passwordHash }).from(schema.users).where(eq(schema.users.id, me.id));
    if (!u || !(await verifyPassword(d.current, u.hash))) return bad({ current: "That isn't your current password." });
    const problem = passwordProblem(d.next);
    if (problem) return bad({ next: problem });
    if (d.next !== d.confirm) return bad({ confirm: "The two new passwords don't match." });
    if (d.next === d.current) return bad({ next: "Choose a password different from the current one." });
    await db.update(schema.users).set({ passwordHash: await hashPassword(d.next), mustChangePassword: false }).where(eq(schema.users.id, me.id));
    // Sign out every other device, then start a fresh session here.
    await destroyAllSessions(me.id);
    await createSession(me.id);
    await audit({ userId: me.id, action: "user.change_password", entity: "user", entityId: me.id, summary: `${me.name} changed their password` });
    revalidatePath("/admin", "layout");
    return { ok: true, message: "Password changed. Other devices have been signed out." };
  });
}

export async function saveMyNotifications(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const me = await authorize();
    const prefs: NotifyPrefs = {};
    for (const t of Object.keys(NOTIFICATION_TYPES) as NotificationType[]) {
      prefs[t] = { app: fd.get(`${t}.app`) === "on", email: fd.get(`${t}.email`) === "on" };
    }
    await db.update(schema.users).set({ notifyPrefs: prefs }).where(eq(schema.users.id, me.id));
    revalidatePath("/admin/settings");
    return { ok: true, message: "Notification settings saved." };
  });
}

/* ───────── Store-wide (settings.manage) ───────── */

const storeSchema = z.object({
  name: z.string().trim().min(2, "Enter the store name.").max(80),
  legalName: z.string().trim().max(120),
  tagline: z.string().trim().max(200),
  about: z.string().trim().max(2000),
  services: z.array(z.string().max(80)).max(20),
  addressLine1: z.string().trim().max(160),
  town: z.string().trim().max(80),
  province: z.string().trim().max(80),
  postal: z.string().trim().max(10),
  mapQuery: z.string().trim().max(200),
  phones: z.array(z.string().regex(/^[0-9+()\s-]{7,20}$/, "Phone numbers may only contain digits, spaces, +, - and brackets.")).max(5),
  email: z.union([z.literal(""), z.email("Enter a valid email or leave it empty.")]),
  facebookUrl: url,
  messengerUrl: url,
  whatsapp: z.string().trim().max(20).regex(/^[0-9+()\s-]*$/, "Digits only, or leave it empty."),
  hours: z.array(z.object({ days: z.string().min(1).max(60), time: z.string().min(1).max(60) })).max(10),
  siteUrl: z.string().trim().max(200).refine((v) => v === "" || /^https?:\/\/[^\s/]+/i.test(v), "Use the full website address, e.g. https://kuyajets.com"),
});

export async function saveStore(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const me = await authorize("settings.manage");
    const raw = formObject(fd);
    const hours = lines(raw.hours).map((l) => {
      const [days, ...rest] = l.split("|");
      if (!rest.length) throw new UserError(`Write each opening-hours line as "Days | Time", e.g. "Monday to Saturday | 8:00 AM – 5:30 PM".`);
      return { days: days!.trim(), time: rest.join("|").trim() };
    });
    const d = storeSchema.parse({ ...raw, services: lines(raw.services), phones: lines(raw.phones), hours });
    const before = await getSetting("store");
    await saveSetting("store", { ...d, siteUrl: d.siteUrl.replace(/\/+$/, "") }, me.id);
    const changed = (Object.keys(d) as (keyof typeof d)[]).filter((k) => JSON.stringify(before[k]) !== JSON.stringify(d[k]));
    await audit({ userId: me.id, action: "settings.store", entity: "settings", entityId: "store", summary: `Updated store information${changed.length ? `: ${changed.join(", ")}` : ""}` });
    revalidatePath("/", "layout"); // the website shows these details everywhere
    return { ok: true, message: "Store information saved. The website shows the new details now." };
  });
}

export async function saveOperations(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const me = await authorize("settings.manage");
    const raw = formObject(fd);
    const d = z
      .object({
        defaultLowStock: z.coerce.number().int("Whole numbers only.").min(0).max(10000),
        refPrefix: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{1,6}$/, "1 to 6 letters or numbers, e.g. S or KJ."),
        emailRecipients: z.array(z.email("One valid email per line.")).max(10),
      })
      .parse({ ...raw, emailRecipients: lines(raw.emailRecipients).map((e) => e.toLowerCase()) });
    await saveSetting("inventory", { defaultLowStock: d.defaultLowStock }, me.id);
    await saveSetting("sales", { refPrefix: d.refPrefix }, me.id);
    await saveSetting("notifications", { emailRecipients: d.emailRecipients }, me.id);
    await audit({
      userId: me.id, action: "settings.operations", entity: "settings", entityId: "operations",
      summary: `Low-stock level ${d.defaultLowStock}, sale prefix ${d.refPrefix}, ${d.emailRecipients.length} inquiry email recipient(s)`,
    });
    revalidatePath("/admin", "layout");
    revalidatePath("/", "layout");
    return { ok: true, message: "Settings saved." };
  });
}
