import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { SaleForm } from "@/components/admin/SaleForm";
import { PageTitle } from "@/components/admin/ui";
import { db, schema } from "@/db";
import { localDateTimeValue } from "@/lib/format";
import { inquiryRef } from "@/lib/inquiry-status";
import { int } from "@/lib/server/admin-data";
import { requireUser } from "@/lib/server/auth";

export const metadata: Metadata = { title: "Record sale" };
const P = schema.products;
const pick = { id: P.id, name: P.name, sku: P.sku, price: P.price, stockQty: P.stockQty, reservedQty: P.reservedQty };

export default async function NewSale({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser("sales.record");
  const sp = await searchParams;
  const productId = int(sp.product);
  const inquiryId = int(sp.inquiry);
  let inquiry;
  const initial = [];
  if (inquiryId) {
    const [r] = await db.select({ i: schema.inquiries, name: schema.customers.name }).from(schema.inquiries).innerJoin(schema.customers, eq(schema.customers.id, schema.inquiries.customerId)).where(eq(schema.inquiries.id, inquiryId));
    if (r) {
      inquiry = { id: r.i.id, ref: inquiryRef(r.i.id), customerId: r.i.customerId, customerName: r.name, reservedQty: r.i.reservedQty, productId: r.i.productId };
      if (r.i.productId) {
        const [p] = await db.select(pick).from(P).where(eq(P.id, r.i.productId));
        if (p) initial.push({ product: p, qty: r.i.quantity, unitPrice: p.price });
      }
    }
  } else if (productId) {
    const [p] = await db.select(pick).from(P).where(eq(P.id, productId));
    if (p) initial.push({ product: p, qty: 1, unitPrice: p.price });
  }
  return (
    <>
      <PageTitle title="Record sale" back={{ href: "/admin/sales", label: "Sales records" }}>
        For sales made at the counter. Stock is deducted when you save; if any item doesn&rsquo;t have enough stock, nothing is saved.
      </PageTitle>
      <div className="max-w-5xl"><SaleForm initial={initial} inquiry={inquiry} now={localDateTimeValue()} /></div>
    </>
  );
}
