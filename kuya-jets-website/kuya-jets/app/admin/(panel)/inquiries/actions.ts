"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, schema } from "@/db";
import { INQUIRY_STATUS_LABEL, INQUIRY_STATUSES, inquiryRef } from "@/lib/inquiry-status";
import { parseManilaLocal } from "@/lib/format";
import { normalizePhone } from "@/lib/phone";
import { formObject, run, UserError, type ActionResult } from "@/lib/server/action";
import { audit } from "@/lib/server/audit";
import { authorize } from "@/lib/server/auth";
import { findOrCreateCustomer } from "@/lib/server/customers";
import { notify } from "@/lib/server/notifications";
import { getSettings } from "@/lib/server/settings";
import { releaseStock, reserveStock } from "@/lib/server/stock";

const I = schema.inquiries;
const refresh = () => revalidatePath("/", "layout");
const t = (n: number) => z.string().trim().max(n);

/**
 * Changes an inquiry's status. Moving to "Interested / reserved" can hold
 * stock for the customer; leaving that status (other than by recording a
 * sale) gives the stock back. Every change is written to the inquiry timeline.
 */
export async function updateInquiryStatus(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const user = await authorize("inquiries.manage");
    const d = z
      .object({
        id: z.coerce.number().int().positive(),
        status: z.enum(INQUIRY_STATUSES),
        outcome: t(500).optional().default(""),
        reserveQty: z.union([z.literal(""), z.coerce.number().int().min(0).max(10000)]).optional().transform((v) => (v === "" || v == null ? 0 : v)),
      })
      .parse(formObject(fd));
    const { defaultLowStock } = (await getSettings()).inventory;

    const msg = await db.transaction(async (tx) => {
      const [inq] = await tx.select().from(I).where(eq(I.id, d.id)).for("update");
      if (!inq) throw new UserError("Inquiry not found.");
      const ref = inquiryRef(inq.id);
      const notes: string[] = [];

      // Reservation changes
      let reserved = inq.reservedQty;
      const target = d.status === "reserved" ? d.reserveQty : 0;
      if (target > 0 && !inq.productId) throw new UserError("This inquiry has no product attached, so stock can't be reserved.");
      if (target > reserved) {
        await reserveStock(tx, { productId: inq.productId!, qty: target - reserved, userId: user.id, inquiryId: inq.id, reference: ref, defaultLowStock });
        notes.push(`Reserved ${target - reserved} unit(s).`);
        reserved = target;
      } else if (target < reserved && inq.productId) {
        await releaseStock(tx, { productId: inq.productId, qty: reserved - target, userId: user.id, inquiryId: inq.id, reference: ref, reason: `Released for ${ref} (${INQUIRY_STATUS_LABEL[d.status]})` });
        notes.push(`Released ${reserved - target} reserved unit(s).`);
        reserved = target;
      }

      const closed = d.status === "completed" || d.status === "cancelled";
      await tx
        .update(I)
        .set({
          status: d.status,
          reservedQty: reserved,
          outcome: d.outcome || inq.outcome,
          closedAt: closed ? inq.closedAt ?? new Date() : null,
        })
        .where(eq(I.id, inq.id));

      if (inq.status !== d.status) notes.unshift(`Status: ${INQUIRY_STATUS_LABEL[inq.status]} → ${INQUIRY_STATUS_LABEL[d.status]}.`);
      if (d.outcome && d.outcome !== inq.outcome) notes.push(`Outcome: ${d.outcome}`);
      if (d.status === "completed" && !inq.outcome && !d.outcome) notes.push("Tip: if the customer bought something, record it in Sales so stock and reports stay correct.");
      if (notes.length) await tx.insert(schema.inquiryNotes).values({ inquiryId: inq.id, userId: user.id, kind: "status", body: notes.join(" ") });
      return notes.join(" ") || "No changes.";
    });
    await audit({ userId: user.id, action: "inquiry.status", entity: "inquiry", entityId: d.id, summary: msg });
    refresh();
    return { ok: true, message: "Inquiry updated." };
  });
}

export async function assignInquiry(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const user = await authorize("inquiries.manage");
    const d = z.object({ id: z.coerce.number().int().positive(), assignedTo: z.union([z.literal(""), z.uuid()]) }).parse(formObject(fd));
    const assignee = d.assignedTo ? (await db.select({ id: schema.users.id, name: schema.users.name }).from(schema.users).where(eq(schema.users.id, d.assignedTo)))[0] : null;
    if (d.assignedTo && !assignee) throw new UserError("That staff member doesn't exist.");
    await db.transaction(async (tx) => {
      await tx.update(I).set({ assignedTo: assignee?.id ?? null }).where(eq(I.id, d.id));
      await tx.insert(schema.inquiryNotes).values({ inquiryId: d.id, userId: user.id, kind: "status", body: assignee ? `Assigned to ${assignee.name}.` : "Unassigned." });
    });
    refresh();
    return { ok: true, message: assignee ? `Assigned to ${assignee.name}.` : "Unassigned." };
  });
}

export async function addInquiryNote(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const user = await authorize("inquiries.manage");
    const d = z
      .object({ id: z.coerce.number().int().positive(), body: t(2000).min(1, "Write a note."), kind: z.enum(["note", "contact"]).default("note") })
      .parse(formObject(fd));
    await db.transaction(async (tx) => {
      await tx.insert(schema.inquiryNotes).values({ inquiryId: d.id, userId: user.id, kind: d.kind, body: d.body });
      // Logging a contact attempt on a new inquiry moves it to "Contacted".
      if (d.kind === "contact") {
        const [inq] = await tx.select({ status: I.status }).from(I).where(eq(I.id, d.id));
        if (inq?.status === "new") {
          await tx.update(I).set({ status: "contacted" }).where(eq(I.id, d.id));
          await tx.insert(schema.inquiryNotes).values({ inquiryId: d.id, userId: user.id, kind: "status", body: "Status: New inquiry → Contacted." });
        }
      } else {
        await tx.update(I).set({ updatedAt: new Date() }).where(eq(I.id, d.id));
      }
    });
    refresh();
    return { ok: true, message: d.kind === "contact" ? "Contact logged." : "Note added." };
  });
}

export async function addFollowUp(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const user = await authorize("inquiries.manage");
    const d = z
      .object({
        inquiryId: z.union([z.literal(""), z.coerce.number().int().positive()]).optional(),
        customerId: z.coerce.number().int().positive(),
        dueAt: z.string().min(1, "Pick a date and time."),
        note: t(500).optional().default(""),
        assignedTo: z.union([z.literal(""), z.uuid()]).optional(),
      })
      .parse(formObject(fd));
    const due = parseManilaLocal(d.dueAt);
    if (!due) throw new UserError("Pick a valid date and time.", { dueAt: "Invalid date" });
    await db.insert(schema.followUps).values({
      inquiryId: d.inquiryId || null,
      customerId: d.customerId,
      dueAt: due,
      note: d.note,
      assignedTo: d.assignedTo || user.id,
      createdBy: user.id,
    });
    if (d.inquiryId) await db.insert(schema.inquiryNotes).values({ inquiryId: d.inquiryId, userId: user.id, kind: "status", body: `Follow-up scheduled${d.note ? `: ${d.note}` : "."}` });
    refresh();
    return { ok: true, message: "Follow-up scheduled." };
  });
}

export async function completeFollowUp(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const user = await authorize("inquiries.manage");
    const id = z.coerce.number().int().positive().parse(fd.get("id"));
    const [f] = await db.update(schema.followUps).set({ completedAt: new Date(), completedBy: user.id }).where(eq(schema.followUps.id, id)).returning();
    if (f?.inquiryId) await db.insert(schema.inquiryNotes).values({ inquiryId: f.inquiryId, userId: user.id, kind: "status", body: `Follow-up done${f.note ? `: ${f.note}` : "."}` });
    refresh();
    return { ok: true, message: "Follow-up marked done." };
  });
}

/** Staff record an inquiry that came by phone, walk-in or Facebook. */
export async function createInquiry(_prev: ActionResult<{ id: number }>, fd: FormData): Promise<ActionResult<{ id: number }>> {
  const res = await run<{ id: number }>(async () => {
    const user = await authorize("inquiries.manage");
    const d = z
      .object({
        name: t(80).min(2, "Enter the customer's name."),
        mobile: t(30).optional().default(""),
        email: t(120).optional().default("").refine((v) => !v || z.email().safeParse(v).success, "Enter a valid email."),
        productId: z.union([z.literal(""), z.coerce.number().int().positive()]).optional(),
        vehicle: t(120).optional().default(""),
        quantity: z.coerce.number().int().min(1).max(999).default(1),
        message: t(1000).optional().default(""),
        source: z.enum(["phone", "walk_in", "facebook", "other", "website"]),
      })
      .parse(formObject(fd));
    if (d.mobile && !normalizePhone(d.mobile)) throw new UserError("Check the mobile number.", { mobile: "Doesn't look like a phone number." });
    const product = d.productId
      ? (await db.select({ id: schema.products.id, name: schema.products.name, sku: schema.products.sku, price: schema.products.price }).from(schema.products).where(eq(schema.products.id, d.productId)))[0]
      : undefined;
    const id = await db.transaction(async (tx) => {
      const c = await findOrCreateCustomer(tx, { name: d.name, mobile: d.mobile, email: d.email });
      const [inq] = await tx
        .insert(I)
        .values({
          customerId: c.id, productId: product?.id ?? null, productName: product?.name ?? null, productSku: product?.sku ?? null, productPrice: product?.price ?? null,
          contactName: d.name, contactMobile: normalizePhone(d.mobile), contactEmail: d.email.toLowerCase() || null,
          vehicle: d.vehicle, quantity: d.quantity, message: d.message, source: d.source, assignedTo: user.id,
        })
        .returning({ id: I.id });
      await tx.insert(schema.inquiryNotes).values({ inquiryId: inq!.id, userId: user.id, kind: "system", body: `Recorded by ${user.name}${c.created ? " (new customer)" : " (existing customer)"}.` });
      await notify(tx, "new_inquiry", { title: `New inquiry from ${d.name}`, body: product ? `${product.name} × ${d.quantity}` : d.message.slice(0, 140), link: `/admin/inquiries/${inq!.id}` });
      return inq!.id;
    });
    await audit({ userId: user.id, action: "inquiry.create", entity: "inquiry", entityId: id, summary: `Recorded inquiry from ${d.name}` });
    refresh();
    return { ok: true, data: { id } };
  });
  if (res?.ok && res.data) redirect(`/admin/inquiries/${res.data.id}`);
  return res;
}
