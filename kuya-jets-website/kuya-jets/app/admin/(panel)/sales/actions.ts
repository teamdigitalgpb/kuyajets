"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { parseManilaLocal } from "@/lib/format";
import { formObject, run, UserError, type ActionResult } from "@/lib/server/action";
import { audit } from "@/lib/server/audit";
import { authorize } from "@/lib/server/auth";
import { recordSale, voidSale } from "@/lib/server/sales";
import { getSettings } from "@/lib/server/settings";

const t = (n: number) => z.string().trim().max(n);

const saleSchema = z.object({
  refNo: t(40).optional().default("").refine((v) => !v || /^[A-Za-z0-9._/#-]+$/.test(v), "Use letters, numbers and dashes only."),
  soldAt: z.string().min(1, "Enter the date and time of the sale."),
  paymentMethod: z.enum(["cash", "gcash", "maya", "bank", "card", "credit", "other"]),
  discount: z.union([z.literal(""), z.coerce.number().min(0, "Can't be negative.").max(10_000_000)]).optional().transform((v) => (v === "" || v == null ? 0 : v)),
  notes: t(500).optional().default(""),
  customerName: t(80).optional().default(""),
  customerMobile: t(30).optional().default(""),
  customerEmail: t(120).optional().default(""),
  customerId: z.union([z.literal(""), z.coerce.number().int().positive()]).optional(),
  inquiryId: z.union([z.literal(""), z.coerce.number().int().positive()]).optional(),
  items: z.string().transform((s, ctx) => {
    try {
      return z
        .array(z.object({ productId: z.number().int().positive(), qty: z.number().int().min(1).max(100_000), unitPrice: z.number().min(0).max(10_000_000) }))
        .min(1)
        .max(100)
        .parse(JSON.parse(s));
    } catch {
      ctx.addIssue({ code: "custom", message: "Add at least one item with a quantity and price." });
      return z.NEVER;
    }
  }),
});

/** Records a sale made at the counter and deducts stock in the same transaction. */
export async function createSale(_prev: ActionResult<{ id: number }>, fd: FormData): Promise<ActionResult<{ id: number }>> {
  const res = await run<{ id: number }>(async () => {
    const user = await authorize("sales.record");
    const d = saleSchema.parse(formObject(fd));
    const soldAt = parseManilaLocal(d.soldAt);
    if (!soldAt) throw new UserError("Check the date and time.", { soldAt: "Invalid date" });
    if (soldAt.getTime() > Date.now() + 10 * 60_000) throw new UserError("The sale date can't be in the future.", { soldAt: "In the future" });
    const settings = await getSettings();
    const { saleId, refNo } = await db.transaction((tx) =>
      recordSale(
        tx,
        {
          refNo: d.refNo,
          soldAt,
          paymentMethod: d.paymentMethod,
          discount: d.discount,
          notes: d.notes,
          customerId: d.customerId || null,
          customerName: d.customerName,
          customerMobile: d.customerMobile,
          customerEmail: d.customerEmail,
          inquiryId: d.inquiryId || null,
          items: d.items,
        },
        user.id,
        { refPrefix: settings.sales.refPrefix, defaultLowStock: settings.inventory.defaultLowStock },
      ),
    );
    await audit({ userId: user.id, action: "sale.create", entity: "sale", entityId: saleId, summary: `Recorded sale ${refNo}`, details: { items: d.items, discount: d.discount } });
    revalidatePath("/", "layout");
    return { ok: true, data: { id: saleId } };
  });
  if (res?.ok && res.data) redirect(`/admin/sales/${res.data.id}?created=1`);
  return res;
}

export async function cancelSale(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const user = await authorize("sales.void");
    const d = z.object({ id: z.coerce.number().int().positive(), reason: t(300).min(3, "Say why the sale is being voided.") }).parse(formObject(fd));
    const settings = await getSettings();
    const ref = await db.transaction((tx) => voidSale(tx, d.id, user.id, d.reason, settings.inventory.defaultLowStock));
    await audit({ userId: user.id, action: "sale.void", entity: "sale", entityId: d.id, summary: `Voided sale ${ref}: ${d.reason}` });
    revalidatePath("/", "layout");
    return { ok: true, message: "Sale voided and items returned to stock." };
  });
}
