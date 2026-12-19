/**
 * Database tests for the stock, sales and customer rules. They run against
 * TEST_DATABASE_URL (a throwaway database; every table is emptied first).
 *   TEST_DATABASE_URL=postgres://…/kuyajets_test npm run test:integration
 */
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { findOrCreateCustomer, mergeCustomers, possibleDuplicates } from "@/lib/server/customers";
import { recordSale, voidSale } from "@/lib/server/sales";
import { changeStock, releaseStock, reserveStock, setCountedStock } from "@/lib/server/stock";

if (process.env.TEST_DATABASE_URL) process.env.DATABASE_URL = process.env.TEST_DATABASE_URL; // db connects lazily, so this is in time

const P = schema.products;
let userId = "";
let catId = 0;
const opts = { refPrefix: "T", defaultLowStock: 3 };

async function product(sku: string, stock: number, price = 100) {
  const [p] = await db.insert(P).values({ sku, name: `Item ${sku}`, slug: sku.toLowerCase(), categoryId: catId, price: price.toFixed(2), stockQty: stock }).returning();
  return p!;
}
const stockOf = async (id: number) => (await db.select({ s: P.stockQty, r: P.reservedQty }).from(P).where(eq(P.id, id)))[0]!;

before(async () => {
  if (!/_(it|test)\b/.test(process.env.DATABASE_URL ?? "")) throw new Error("Refusing: DATABASE_URL must point at a test database (name ending in _it or _test).");
  await db.execute(sql`truncate users, categories, brands, products, customers, inquiries, sales, stock_movements, notifications, activity_logs, settings restart identity cascade`);
  const [u] = await db.insert(schema.users).values({ name: "Tester", email: "t@example.test", passwordHash: "x", role: "owner" }).returning();
  userId = u!.id;
  const [c] = await db.insert(schema.categories).values({ name: "Parts", slug: "parts" }).returning();
  catId = c!.id;
});
after(async () => {
  const g = globalThis as unknown as { kjPool?: { end(): Promise<void> } };
  await g.kjPool?.end();
});

test("stock in / out records every movement and never goes negative", async () => {
  const p = await product("A1", 5);
  await db.transaction((tx) => changeStock(tx, { productId: p.id, type: "stock_in", delta: 10, userId, reason: "Delivery", defaultLowStock: 3 }));
  await db.transaction((tx) => changeStock(tx, { productId: p.id, type: "stock_out", delta: -4, userId, reason: "Damaged", defaultLowStock: 3 }));
  assert.equal((await stockOf(p.id)).s, 11);
  await assert.rejects(db.transaction((tx) => changeStock(tx, { productId: p.id, type: "stock_out", delta: -12, userId, defaultLowStock: 3 })), /only 11 in stock/);
  assert.equal((await stockOf(p.id)).s, 11, "failed change leaves stock untouched");
  const moves = await db.select().from(schema.stockMovements).where(eq(schema.stockMovements.productId, p.id)).orderBy(schema.stockMovements.id);
  assert.deepEqual(moves.map((m) => [m.type, m.prevQty, m.qtyChange, m.newQty, m.userId === userId]), [["stock_in", 5, 10, 15, true], ["stock_out", 15, -4, 11, true]]);
  // The database itself also refuses negative stock.
  await assert.rejects(db.update(P).set({ stockQty: -1 }).where(eq(P.id, p.id)));
});

test("low-stock and out-of-stock alerts are sent when stock crosses the level", async () => {
  const p = await product("A2", 5);
  await db.transaction((tx) => changeStock(tx, { productId: p.id, type: "stock_out", delta: -2, userId, defaultLowStock: 3 }));
  await db.transaction((tx) => changeStock(tx, { productId: p.id, type: "stock_out", delta: -3, userId, defaultLowStock: 3 }));
  const n = await db.select({ type: schema.notifications.type }).from(schema.notifications).where(sql`${schema.notifications.title} like ${"%" + p.name + "%"}`);
  assert.deepEqual(n.map((x) => x.type).sort(), ["low_stock", "out_of_stock"]);
});

test("a stock count sets the exact number as an adjustment and clears 'needs recount'", async () => {
  const p = await product("A3", 0);
  await db.update(P).set({ needsRecount: true }).where(eq(P.id, p.id));
  await db.transaction((tx) => setCountedStock(tx, { productId: p.id, counted: 7, userId, reason: "Shelf count", defaultLowStock: 3 }));
  const [row] = await db.select().from(P).where(eq(P.id, p.id));
  assert.equal(row!.stockQty, 7);
  assert.equal(row!.needsRecount, false);
  await assert.rejects(db.transaction((tx) => setCountedStock(tx, { productId: p.id, counted: -1, userId, reason: "x", defaultLowStock: 3 })));
});

test("a sale deducts stock in one transaction; if one line is short nothing is saved", async () => {
  const a = await product("S1", 5, 250), b = await product("S2", 1, 80);
  const sale = await db.transaction((tx) => recordSale(tx, { soldAt: new Date(), paymentMethod: "cash", discount: 10, notes: "", items: [{ productId: a.id, qty: 2, unitPrice: 250 }, { productId: b.id, qty: 1, unitPrice: 80 }, { productId: a.id, qty: 1, unitPrice: 250 }] }, userId, opts));
  assert.equal((await stockOf(a.id)).s, 2);
  assert.equal((await stockOf(b.id)).s, 0);
  const [row] = await db.select().from(schema.sales).where(eq(schema.sales.refNo, typeof sale === "object" && sale && "refNo" in sale ? (sale as { refNo: string }).refNo : String(sale)));
  assert.ok(row, "sale saved");
  assert.equal(row!.total, "820.00");
  assert.match(row!.refNo, /^T-\d{4}-\d{6}$/);

  const before = await db.select({ n: sql<number>`count(*)::int` }).from(schema.sales);
  await assert.rejects(db.transaction((tx) => recordSale(tx, { soldAt: new Date(), paymentMethod: "cash", discount: 0, notes: "", items: [{ productId: a.id, qty: 1, unitPrice: 250 }, { productId: b.id, qty: 1, unitPrice: 80 }] }, userId, opts)));
  assert.equal((await stockOf(a.id)).s, 2, "first line rolled back too");
  assert.deepEqual(await db.select({ n: sql<number>`count(*)::int` }).from(schema.sales), before);

  await db.transaction((tx) => voidSale(tx, row!.id, userId, "Customer returned", 3));
  assert.equal((await stockOf(a.id)).s, 5, "void returns stock");
  await assert.rejects(db.transaction((tx) => voidSale(tx, row!.id, userId, "again", 3)), /already voided/);
});

test("two people selling the last unit at the same time: only one sale goes through", async () => {
  const p = await product("RACE", 1);
  const sell = () => db.transaction((tx) => recordSale(tx, { soldAt: new Date(), paymentMethod: "cash", discount: 0, notes: "", items: [{ productId: p.id, qty: 1, unitPrice: 100 }] }, userId, opts));
  const results = await Promise.allSettled([sell(), sell(), sell()]);
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  assert.equal((await stockOf(p.id)).s, 0);
});

test("reservations hold stock without deducting it, and block selling held units", async () => {
  const p = await product("R1", 3);
  const cust = await db.transaction((tx) => findOrCreateCustomer(tx, { name: "Ana", mobile: "09170000001" }));
  const [inq] = await db.insert(schema.inquiries).values({ customerId: cust.id, productId: p.id, contactName: "Ana", quantity: 2 }).returning();
  assert.equal((await stockOf(p.id)).s, 3, "an inquiry alone never changes stock");
  await db.transaction(async (tx) => {
    // As the inquiry page does when status becomes "Interested / reserved".
    await reserveStock(tx, { productId: p.id, qty: 2, userId, inquiryId: inq!.id, reference: "INQ", defaultLowStock: 3 });
    await tx.update(schema.inquiries).set({ status: "reserved", reservedQty: 2 }).where(eq(schema.inquiries.id, inq!.id));
  });
  assert.deepEqual(await stockOf(p.id), { s: 3, r: 2 });
  await assert.rejects(db.transaction((tx) => reserveStock(tx, { productId: p.id, qty: 2, userId, inquiryId: inq!.id, reference: "INQ", defaultLowStock: 3 })), /Only 1/);
  await assert.rejects(db.transaction((tx) => changeStock(tx, { productId: p.id, type: "stock_out", delta: -2, userId, defaultLowStock: 3 })), /reserved/);
  // Selling to the customer who reserved consumes the reservation.
  await db.transaction((tx) => recordSale(tx, { soldAt: new Date(), paymentMethod: "cash", discount: 0, notes: "", inquiryId: inq!.id, items: [{ productId: p.id, qty: 2, unitPrice: 100 }] }, userId, opts));
  assert.deepEqual(await stockOf(p.id), { s: 1, r: 0 });
  const [done] = await db.select().from(schema.inquiries).where(eq(schema.inquiries.id, inq!.id));
  assert.equal(done!.status, "completed");
  await db.transaction((tx) => releaseStock(tx, { productId: p.id, qty: 5, userId, inquiryId: inq!.id, reference: "INQ", reason: "x" }));
  assert.deepEqual(await stockOf(p.id), { s: 1, r: 0 }, "releasing more than held is harmless");
});

test("customers are matched by mobile or email, never by name alone", async () => {
  const a = await db.transaction((tx) => findOrCreateCustomer(tx, { name: "Juan Dela Cruz", mobile: "0917 555 0001" }));
  const b = await db.transaction((tx) => findOrCreateCustomer(tx, { name: "juan", mobile: "+63 917-555-0001" }));
  assert.equal(a.id, b.id, "same number in another format = same customer");
  const c = await db.transaction((tx) => findOrCreateCustomer(tx, { name: "Maria", email: "MARIA@Example.test" }));
  const d = await db.transaction((tx) => findOrCreateCustomer(tx, { name: "Maria S.", email: "maria@example.test" }));
  assert.equal(c.id, d.id);
  const e = await db.transaction((tx) => findOrCreateCustomer(tx, { name: "Juan Dela Cruz", mobile: "0918 000 0000" }));
  assert.notEqual(e.id, a.id, "same name, different number = separate record");
  const dupes = await possibleDuplicates(db);
  assert.ok(JSON.stringify(dupes).includes(String(e.id)), "listed for review");
  await db.transaction((tx) => mergeCustomers(tx, e.id, a.id));
  const [merged] = await db.select().from(schema.customers).where(eq(schema.customers.id, e.id));
  assert.equal(merged!.mergedIntoId, a.id);
});
