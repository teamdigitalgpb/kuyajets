import "server-only";
import { eq } from "drizzle-orm";
import { schema, type Tx } from "@/db";
import { isoDay } from "@/lib/format";
import { UserError } from "./action";
import { findOrCreateCustomer } from "./customers";
import { changeStock, lockProduct } from "./stock";

export type SaleInput = {
  refNo?: string;
  soldAt: Date;
  paymentMethod: string;
  discount: number;
  notes: string;
  customerId?: number | null;
  customerName?: string;
  customerMobile?: string;
  customerEmail?: string;
  inquiryId?: number | null;
  items: { productId: number; qty: number; unitPrice: number }[];
};

const money = (n: number) => (Math.round(n * 100) / 100).toFixed(2);

/**
 * Records an in-store sale and deducts stock, all in one transaction: if any
 * line can't be filled (not enough stock), nothing is saved.
 */
export async function recordSale(tx: Tx, s: SaleInput, userId: string, opts: { refPrefix: string; defaultLowStock: number }) {
  // Combine repeated lines for the same product.
  const lines = new Map<number, { qty: number; unitPrice: number }>();
  for (const it of s.items) {
    const prev = lines.get(it.productId);
    lines.set(it.productId, { qty: (prev?.qty ?? 0) + it.qty, unitPrice: it.unitPrice });
  }
  if (!lines.size) throw new UserError("Add at least one item.");

  // Linked inquiry (its reservation, if any, is used up by this sale).
  let inquiry: typeof schema.inquiries.$inferSelect | undefined;
  if (s.inquiryId) {
    [inquiry] = await tx.select().from(schema.inquiries).where(eq(schema.inquiries.id, s.inquiryId)).for("update");
    if (!inquiry) throw new UserError("The linked inquiry no longer exists.");
  }

  let customerId = s.customerId ?? inquiry?.customerId ?? null;
  let customerName = s.customerName?.trim() ?? "";
  if (!customerId && customerName && (s.customerMobile || s.customerEmail)) {
    customerId = (await findOrCreateCustomer(tx, { name: customerName, mobile: s.customerMobile, email: s.customerEmail })).id;
  }
  if (customerId && !customerName) {
    const [c] = await tx.select({ name: schema.customers.name }).from(schema.customers).where(eq(schema.customers.id, customerId));
    customerName = c?.name ?? "";
  }

  // Lock products in id order (prevents deadlocks between two simultaneous sales).
  const ids = [...lines.keys()].sort((a, b) => a - b);
  const snapshot = new Map<number, { sku: string; name: string; cost: string | null }>();
  for (const id of ids) {
    await lockProduct(tx, id);
    const [p] = await tx
      .select({ sku: schema.products.sku, name: schema.products.name, cost: schema.products.costPrice, status: schema.products.status })
      .from(schema.products)
      .where(eq(schema.products.id, id));
    if (!p) throw new UserError("A product in this sale no longer exists.");
    snapshot.set(id, { sku: p.sku, name: p.name, cost: p.cost });
  }

  const subtotal = ids.reduce((sum, id) => sum + lines.get(id)!.qty * lines.get(id)!.unitPrice, 0);
  if (s.discount > subtotal) throw new UserError("The discount can't be more than the subtotal.", { discount: "Too large" });

  const tmpRef = s.refNo?.trim() || `TMP-${crypto.randomUUID()}`;
  const [sale] = await tx
    .insert(schema.sales)
    .values({
      refNo: tmpRef,
      soldAt: s.soldAt,
      userId,
      customerId,
      customerName,
      inquiryId: inquiry?.id ?? null,
      subtotal: money(subtotal),
      discount: money(s.discount),
      total: money(subtotal - s.discount),
      paymentMethod: s.paymentMethod,
      notes: s.notes,
    })
    .returning({ id: schema.sales.id });
  const saleId = sale!.id;
  // Auto reference numbers come from the row id, so they're unique without a race: S-2026-000042.
  const refNo = s.refNo?.trim() || `${opts.refPrefix}-${isoDay(s.soldAt).slice(0, 4)}-${String(saleId).padStart(6, "0")}`;
  if (!s.refNo?.trim()) await tx.update(schema.sales).set({ refNo }).where(eq(schema.sales.id, saleId));

  let reservedLeft = inquiry?.reservedQty ?? 0;
  for (const id of ids) {
    const line = lines.get(id)!;
    const snap = snapshot.get(id)!;
    const consume = inquiry && inquiry.productId === id ? Math.min(reservedLeft, line.qty) : 0;
    reservedLeft -= consume;
    await tx.insert(schema.saleItems).values({
      saleId,
      productId: id,
      sku: snap.sku,
      name: snap.name,
      qty: line.qty,
      unitPrice: money(line.unitPrice),
      unitCost: snap.cost,
      lineTotal: money(line.qty * line.unitPrice),
    });
    await changeStock(tx, {
      productId: id,
      type: "sale",
      delta: -line.qty,
      userId,
      reason: "Sold in store",
      reference: refNo,
      saleId,
      inquiryId: inquiry?.id,
      consumeReserved: consume,
      defaultLowStock: opts.defaultLowStock,
    });
  }

  if (inquiry) {
    await tx
      .update(schema.inquiries)
      .set({ reservedQty: Math.max(0, reservedLeft), status: "completed", closedAt: new Date(), outcome: inquiry.outcome || `Sold (${refNo})` })
      .where(eq(schema.inquiries.id, inquiry.id));
    await tx.insert(schema.inquiryNotes).values({
      inquiryId: inquiry.id,
      userId,
      kind: "status",
      body: `Sale ${refNo} recorded. Status set to Completed.`,
    });
  }

  return { saleId, refNo };
}

/** Voids a sale and puts its items back into stock. */
export async function voidSale(tx: Tx, saleId: number, userId: string, reason: string, defaultLowStock: number) {
  const [sale] = await tx.select().from(schema.sales).where(eq(schema.sales.id, saleId)).for("update");
  if (!sale) throw new UserError("Sale not found.");
  if (sale.status === "void") throw new UserError("This sale was already voided.");
  const items = await tx.select().from(schema.saleItems).where(eq(schema.saleItems.saleId, saleId)).orderBy(schema.saleItems.productId);
  for (const it of items) {
    if (!it.productId) continue; // product deleted; nothing to return stock to
    await changeStock(tx, {
      productId: it.productId,
      type: "sale_void",
      delta: it.qty,
      userId,
      reason: `Sale voided: ${reason}`,
      reference: sale.refNo,
      saleId,
      defaultLowStock,
    });
  }
  await tx
    .update(schema.sales)
    .set({ status: "void", voidedAt: new Date(), voidedBy: userId, voidReason: reason })
    .where(eq(schema.sales.id, saleId));
  return sale.refNo;
}
