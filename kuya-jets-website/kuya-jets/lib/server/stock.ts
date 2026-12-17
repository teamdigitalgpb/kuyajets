import "server-only";
import { eq, sql } from "drizzle-orm";
import { schema, type Tx } from "@/db";
import { UserError } from "./action";
import { notify } from "./notifications";

/**
 * Every change to a product's stock goes through this file, inside a database
 * transaction, with the product row locked (SELECT … FOR UPDATE). That means:
 *  - two staff recording sales at the same moment can't both sell the last unit;
 *  - every change writes a stock_movements row with before/after quantities,
 *    the person responsible and the reason;
 *  - quantities can't go negative (checked here, and again by CHECK constraints).
 *
 * Customer inquiries never change stock. Only sales, stock in/out, adjustments
 * and explicit reservations do.
 */

export type MovementType = (typeof schema.movementType.enumValues)[number];

type Locked = {
  id: number;
  sku: string;
  name: string;
  stockQty: number;
  reservedQty: number;
  lowStockThreshold: number | null;
};

export async function lockProduct(tx: Tx, productId: number): Promise<Locked> {
  const res = await tx.execute<{
    id: number;
    sku: string;
    name: string;
    stock_qty: number;
    reserved_qty: number;
    low_stock_threshold: number | null;
  }>(sql`select id, sku, name, stock_qty, reserved_qty, low_stock_threshold from products where id = ${productId} for update`);
  const r = res.rows[0];
  if (!r) throw new UserError("That product no longer exists.");
  return {
    id: r.id,
    sku: r.sku,
    name: r.name,
    stockQty: Number(r.stock_qty),
    reservedQty: Number(r.reserved_qty),
    lowStockThreshold: r.low_stock_threshold == null ? null : Number(r.low_stock_threshold),
  };
}

export type StockChange = {
  productId: number;
  type: Exclude<MovementType, "reserve" | "release">;
  /** Signed change to stock_qty. */
  delta: number;
  userId: string | null;
  reason?: string;
  reference?: string;
  saleId?: number;
  inquiryId?: number;
  /** Units of this product's reservation that this change consumes (a sale for a reserved inquiry). */
  consumeReserved?: number;
  /** Store-wide low-stock default, used when the product has no threshold of its own. */
  defaultLowStock: number;
};

/** Applies one stock change and logs it. Returns the before/after quantities. */
export async function changeStock(tx: Tx, c: StockChange) {
  if (!Number.isInteger(c.delta) || c.delta === 0) throw new UserError("Quantity must be a whole number other than zero.");
  const p = await lockProduct(tx, c.productId);
  const consume = Math.min(c.consumeReserved ?? 0, p.reservedQty);
  const newQty = p.stockQty + c.delta;
  const newReserved = p.reservedQty - consume;

  if (newQty < 0) {
    throw new UserError(`${p.name} (${p.sku}) has only ${p.stockQty} in stock, so ${-c.delta} can't be taken out.`);
  }
  if (c.delta < 0 && newQty < newReserved) {
    const free = p.stockQty - p.reservedQty + consume;
    throw new UserError(
      `${p.name} (${p.sku}): ${p.reservedQty} of ${p.stockQty} units are reserved for customers, so only ${free} can be taken out. Release the reservation first if it's no longer needed.`,
    );
  }

  await tx
    .update(schema.products)
    .set({ stockQty: newQty, reservedQty: newReserved, updatedAt: new Date(), ...(c.type === "adjustment" ? { needsRecount: false } : {}) })
    .where(eq(schema.products.id, p.id));

  await tx.insert(schema.stockMovements).values({
    productId: p.id,
    type: c.type,
    qtyChange: c.delta,
    prevQty: p.stockQty,
    newQty,
    reason: c.reason ?? "",
    reference: c.reference ?? "",
    saleId: c.saleId,
    inquiryId: c.inquiryId,
    userId: c.userId,
  });

  if (consume > 0) {
    await tx.insert(schema.stockMovements).values({
      productId: p.id,
      type: "release",
      qtyChange: 0,
      prevQty: newQty,
      newQty,
      reason: `Reservation of ${consume} used by this sale`,
      reference: c.reference ?? "",
      saleId: c.saleId,
      inquiryId: c.inquiryId,
      userId: c.userId,
    });
  }

  await alertIfCrossed(tx, p, p.stockQty - p.reservedQty, newQty - newReserved, c.defaultLowStock);
  return { prevQty: p.stockQty, newQty, name: p.name, sku: p.sku };
}

/** Sets stock to a counted number (physical count). Records the difference as an adjustment. */
export async function setCountedStock(
  tx: Tx,
  a: { productId: number; counted: number; userId: string; reason: string; defaultLowStock: number },
) {
  if (!Number.isInteger(a.counted) || a.counted < 0) throw new UserError("The counted quantity must be 0 or more.");
  const p = await lockProduct(tx, a.productId);
  if (a.counted === p.stockQty) {
    // Nothing changes, but a confirmed count clears the "needs recount" flag.
    await tx.update(schema.products).set({ needsRecount: false }).where(eq(schema.products.id, p.id));
    return { prevQty: p.stockQty, newQty: p.stockQty, name: p.name, sku: p.sku, unchanged: true };
  }
  if (a.counted < p.reservedQty) {
    throw new UserError(`${p.reservedQty} units are reserved for customers. Release reservations before setting the count below that.`);
  }
  const r = await changeStock(tx, {
    productId: p.id,
    type: "adjustment",
    delta: a.counted - p.stockQty,
    userId: a.userId,
    reason: a.reason,
    defaultLowStock: a.defaultLowStock,
  });
  return { ...r, unchanged: false };
}

/** Holds units for a customer. Reserved units stay in stock but are not shown as available. */
export async function reserveStock(
  tx: Tx,
  r: { productId: number; qty: number; userId: string; inquiryId: number; reference: string; defaultLowStock: number },
) {
  if (!Number.isInteger(r.qty) || r.qty <= 0) throw new UserError("Reserve at least 1 unit.");
  const p = await lockProduct(tx, r.productId);
  const free = p.stockQty - p.reservedQty;
  if (r.qty > free) throw new UserError(`Only ${free} unit${free === 1 ? "" : "s"} of ${p.name} can be reserved right now.`);
  await tx
    .update(schema.products)
    .set({ reservedQty: p.reservedQty + r.qty })
    .where(eq(schema.products.id, p.id));
  await tx.insert(schema.stockMovements).values({
    productId: p.id,
    type: "reserve",
    qtyChange: 0,
    prevQty: p.stockQty,
    newQty: p.stockQty,
    reason: `Reserved ${r.qty} for a customer`,
    reference: r.reference,
    inquiryId: r.inquiryId,
    userId: r.userId,
  });
  await alertIfCrossed(tx, p, free, free - r.qty, r.defaultLowStock);
}

export async function releaseStock(
  tx: Tx,
  r: { productId: number; qty: number; userId: string; inquiryId: number; reference: string; reason: string },
) {
  if (r.qty <= 0) return;
  const p = await lockProduct(tx, r.productId);
  const qty = Math.min(r.qty, p.reservedQty);
  if (qty <= 0) return;
  await tx
    .update(schema.products)
    .set({ reservedQty: p.reservedQty - qty })
    .where(eq(schema.products.id, p.id));
  await tx.insert(schema.stockMovements).values({
    productId: p.id,
    type: "release",
    qtyChange: 0,
    prevQty: p.stockQty,
    newQty: p.stockQty,
    reason: r.reason || `Released ${qty} reserved`,
    reference: r.reference,
    inquiryId: r.inquiryId,
    userId: r.userId,
  });
}

/** Sends a low-stock / out-of-stock notification when availability crosses the threshold downwards. */
async function alertIfCrossed(tx: Tx, p: Locked, before: number, after: number, defaultLowStock: number) {
  if (after >= before) return;
  const threshold = p.lowStockThreshold ?? defaultLowStock;
  const link = `/admin/products/${p.id}`;
  if (after <= 0 && before > 0) {
    await notify(tx, "out_of_stock", { title: `Out of stock: ${p.name}`, body: `${p.sku} has no units available.`, link });
  } else if (after > 0 && after <= threshold && before > threshold) {
    await notify(tx, "low_stock", {
      title: `Low stock: ${p.name}`,
      body: `${p.sku} is down to ${after} available (alert at ${threshold}).`,
      link,
    });
  }
}
