"use server";

import { db, schema } from "@/db";
import { formObject, run, type ActionResult } from "@/lib/server/action";
import { productForInquiry } from "@/lib/server/catalog";
import { findOrCreateCustomer } from "@/lib/server/customers";
import { notify } from "@/lib/server/notifications";
import { rateLimit } from "@/lib/server/rate-limit";
import { clientIp } from "@/lib/server/request";
import { inquirySchema } from "@/lib/validation/inquiry";
import { inquiryRef } from "@/lib/inquiry-status";

/**
 * Public inquiry form handler.
 * Spam protection: a hidden "website" field that people never fill in, a
 * minimum fill time, and per-IP rate limits. An inquiry never changes stock.
 */
export async function submitInquiry(_prev: ActionResult<{ ref: string }>, fd: FormData): Promise<ActionResult<{ ref: string }>> {
  return run(async () => {
    const raw = formObject(fd);
    const startedAt = Number(raw.t);
    const tooFast = !startedAt || Date.now() - startedAt < 2500;
    if (raw.website || tooFast) {
      // Looks automated. Answer like a success so bots learn nothing, but save nothing.
      return { ok: true, data: { ref: "INQ-00000" } };
    }

    const ip = await clientIp();
    const allowed = (await rateLimit("inquiry-10m", ip, 5, 600)) && (await rateLimit("inquiry-day", ip, 20, 86400));
    if (!allowed) return { ok: false, error: "You've sent several inquiries in a short time. Please wait a few minutes, or call us instead." };

    const d = inquirySchema.parse(raw);
    const product = d.productId ? await productForInquiry(d.productId) : null;

    const id = await db.transaction(async (tx) => {
      const customer = await findOrCreateCustomer(tx, { name: d.name, mobile: d.mobile, email: d.email });
      const [inq] = await tx
        .insert(schema.inquiries)
        .values({
          customerId: customer.id,
          productId: product?.id ?? null,
          productName: product?.name ?? null,
          productSku: product?.sku ?? null,
          productPrice: product?.price ?? null,
          contactName: d.name,
          contactMobile: d.mobile,
          contactEmail: d.email,
          vehicle: d.vehicle,
          quantity: d.quantity,
          message: d.message,
          source: "website",
          consentAt: new Date(),
        })
        .returning({ id: schema.inquiries.id });
      await tx.insert(schema.inquiryNotes).values({
        inquiryId: inq!.id,
        kind: "system",
        body: `Received from the website${customer.created ? " (new customer)" : " (matched an existing customer by mobile/email)"}.`,
      });
      await notify(tx, "new_inquiry", {
        title: `New inquiry from ${d.name}`,
        body: product ? `${product.name} (${product.sku}) × ${d.quantity}` : d.message.slice(0, 140),
        link: `/admin/inquiries/${inq!.id}`,
      });
      return inq!.id;
    });
    return { ok: true, data: { ref: inquiryRef(id) } };
  });
}
