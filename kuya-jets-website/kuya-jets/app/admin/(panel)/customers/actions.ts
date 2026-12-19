"use server";

import { sql, and, eq, isNull, ne, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, schema } from "@/db";
import { normalizePhone } from "@/lib/phone";
import { formObject, run, UserError, type ActionResult } from "@/lib/server/action";
import { audit } from "@/lib/server/audit";
import { authorize } from "@/lib/server/auth";
import { mergeCustomers } from "@/lib/server/customers";

const C = schema.customers;
const t = (n: number) => z.string().trim().max(n);

export async function updateCustomer(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const user = await authorize("customers.edit");
    const d = z
      .object({
        id: z.coerce.number().int().positive(),
        name: t(80).min(2, "Enter a name."),
        mobile: t(30).optional().default(""),
        email: t(120).optional().default("").refine((v) => !v || z.email().safeParse(v).success, "Enter a valid email."),
        notes: t(4000).optional().default(""),
      })
      .parse(formObject(fd));
    const mobile = normalizePhone(d.mobile);
    if (d.mobile && !mobile) throw new UserError("Check the mobile number.", { mobile: "Doesn't look like a phone number." });
    const email = d.email.toLowerCase() || null;
    // Warn instead of silently creating a duplicate contact.
    if (mobile || email) {
      const [clash] = await db
        .select({ id: C.id, name: C.name })
        .from(C)
        .where(and(ne(C.id, d.id), isNull(C.mergedIntoId), or(mobile ? eq(C.mobile, mobile) : undefined, email ? eq(C.email, email) : undefined)));
      if (clash) throw new UserError(`“${clash.name}” already has this mobile number or email. Merge the two records instead.`);
    }
    await db.update(C).set({ name: d.name, mobile, email, notes: d.notes }).where(eq(C.id, d.id));
    await audit({ userId: user.id, action: "customer.update", entity: "customer", entityId: d.id, summary: `Updated customer ${d.name}` });
    revalidatePath("/admin", "layout");
    return { ok: true, message: "Customer saved." };
  });
}

export async function mergeCustomer(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  const res = await run(async () => {
    const user = await authorize("customers.edit");
    const d = z.object({ fromId: z.coerce.number().int().positive(), intoId: z.coerce.number().int().positive() }).parse(formObject(fd));
    if (d.fromId === d.intoId) throw new UserError("Pick two different customers.");
    await db.transaction((tx) => mergeCustomers(tx, d.fromId, d.intoId));
    await audit({ userId: user.id, action: "customer.merge", entity: "customer", entityId: d.intoId, summary: `Merged customer #${d.fromId} into #${d.intoId}` });
    revalidatePath("/admin", "layout");
    return { ok: true, message: "Customers merged." };
  });
  if (res?.ok) redirect(`/admin/customers/${formObject(fd).intoId}?merged=1`);
  return res;
}

/**
 * Data Privacy Act request: erase a customer's personal details. Inquiry and
 * sale records stay (for accurate stock and sales history) but no longer
 * contain the person's name, number, email or messages.
 */
export async function eraseCustomer(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  const res = await run(async () => {
    const user = await authorize("customers.edit");
    const id = z.coerce.number().int().positive().parse(fd.get("id"));
    await db.transaction(async (tx) => {
      await tx.update(C).set({ name: `Erased customer #${id}`, mobile: null, email: null, notes: "" }).where(eq(C.id, id));
      await tx
        .update(schema.inquiries)
        .set({ contactName: "Erased", contactMobile: null, contactEmail: null, message: "", vehicle: "" })
        .where(eq(schema.inquiries.customerId, id));
      // Staff notes on their inquiries can contain names or numbers too.
      await tx.execute(sql`update inquiry_notes set body = '[erased]' where inquiry_id in (select id from inquiries where customer_id = ${id})`);
      await tx.update(schema.sales).set({ customerName: "" }).where(eq(schema.sales.customerId, id));
      await tx.update(schema.followUps).set({ note: "" }).where(eq(schema.followUps.customerId, id));
    });
    await audit({ userId: user.id, action: "customer.erase", entity: "customer", entityId: id, summary: `Erased personal data of customer #${id} (privacy request)` });
    revalidatePath("/admin", "layout");
    return { ok: true, message: "Personal details erased." };
  });
  return res;
}
