import "server-only";
import { and, asc, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import { stockStatus } from "@/lib/stock-status";
import { getSettings } from "./settings";
import { fileUrl } from "./storage";

const { products: P, categories: C, brands: B, productImages: I } = schema;

export const escapeLike = (s: string) => s.replace(/[\\%_]/g, (m) => "\\" + m);

export async function allCategories() {
  return db.select({ id: C.id, name: C.name, active: C.active }).from(C).orderBy(asc(C.sortOrder), asc(C.name));
}
export async function allBrands() {
  return db.select({ id: B.id, name: B.name }).from(B).where(eq(B.active, true)).orderBy(asc(B.name));
}

export type AdminProductFilter = {
  q?: string;
  category?: number;
  brand?: number;
  status?: "active" | "draft" | "archived" | "all";
  stock?: "low" | "out" | "recount" | "reserved";
  sort?: "name" | "stock" | "updated" | "price";
  page?: number;
  perPage?: number;
};

/** Product list for the admin (includes cost price; pages must hide it from users without cost.view). */
export async function adminProducts(f: AdminProductFilter) {
  const { defaultLowStock } = (await getSettings()).inventory;
  const threshold = sql`coalesce(${P.lowStockThreshold}, ${defaultLowStock})`;
  const avail = sql`(${P.stockQty} - ${P.reservedQty})`;
  const where: (SQL | undefined)[] = [];
  if (f.q?.trim()) {
    for (const w of f.q.trim().split(/\s+/).slice(0, 6)) {
      const like = `%${escapeLike(w)}%`;
      where.push(or(ilike(P.name, like), ilike(P.sku, like), ilike(B.name, like), ilike(P.storageLocation, like)));
    }
  }
  if (f.category) where.push(eq(P.categoryId, f.category));
  if (f.brand) where.push(eq(P.brandId, f.brand));
  if (!f.status || f.status === "active") where.push(eq(P.status, "active"));
  else if (f.status !== "all") where.push(eq(P.status, f.status));
  if (f.stock === "low") where.push(sql`${avail} > 0 and ${avail} <= ${threshold}`);
  if (f.stock === "out") where.push(sql`${avail} <= 0`);
  if (f.stock === "recount") where.push(eq(P.needsRecount, true));
  if (f.stock === "reserved") where.push(sql`${P.reservedQty} > 0`);

  const order =
    f.sort === "stock" ? [asc(avail), asc(P.name)]
    : f.sort === "updated" ? [desc(P.updatedAt)]
    : f.sort === "price" ? [desc(P.price)]
    : [asc(P.name)];
  const perPage = f.perPage ?? 50;
  const page = Math.max(1, f.page ?? 1);
  const cond = and(...where);
  const [rows, [{ total }]] = await Promise.all([
    db
      .select({
        id: P.id, sku: P.sku, name: P.name, slug: P.slug, price: P.price, costPrice: P.costPrice, stockQty: P.stockQty,
        reservedQty: P.reservedQty, threshold: P.lowStockThreshold, status: P.status, featured: P.featured,
        needsRecount: P.needsRecount, storageLocation: P.storageLocation, updatedAt: P.updatedAt,
        category: C.name, brand: B.name,
        thumbKey: sql<string | null>`(select ${I.thumbKey} from ${I} where ${I.productId} = ${P.id} order by ${I.sortOrder}, ${I.id} limit 1)`,
      })
      .from(P)
      .innerJoin(C, eq(C.id, P.categoryId))
      .leftJoin(B, eq(B.id, P.brandId))
      .where(cond)
      .orderBy(...order)
      .limit(perPage)
      .offset((page - 1) * perPage),
    db.select({ total: sql<number>`count(*)::int` }).from(P).innerJoin(C, eq(C.id, P.categoryId)).leftJoin(B, eq(B.id, P.brandId)).where(cond),
  ]);
  return {
    rows: rows.map((r) => {
      const available = r.stockQty - r.reservedQty;
      const thr = r.threshold ?? defaultLowStock;
      return { ...r, available, thresholdUsed: thr, stock: stockStatus(available, thr, r.status === "active"), thumb: r.thumbKey ? fileUrl(r.thumbKey) : null };
    }),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / perPage)),
    defaultLowStock,
  };
}

/** Inventory headline numbers for active products. */
export async function inventorySummary() {
  const { defaultLowStock } = (await getSettings()).inventory;
  const avail = sql`(${P.stockQty} - ${P.reservedQty})`;
  const thr = sql`coalesce(${P.lowStockThreshold}, ${defaultLowStock})`;
  const [r] = await db
    .select({
      products: sql<number>`count(*)::int`,
      units: sql<number>`coalesce(sum(${P.stockQty}), 0)::int`,
      reserved: sql<number>`coalesce(sum(${P.reservedQty}), 0)::int`,
      low: sql<number>`count(*) filter (where ${avail} > 0 and ${avail} <= ${thr})::int`,
      out: sql<number>`count(*) filter (where ${avail} <= 0)::int`,
      recount: sql<number>`count(*) filter (where ${P.needsRecount})::int`,
      retailValue: sql<string>`coalesce(sum(${P.stockQty} * ${P.price}), 0)`,
      costValue: sql<string>`coalesce(sum(${P.stockQty} * ${P.costPrice}), 0)`,
      missingCost: sql<number>`count(*) filter (where ${P.costPrice} is null and ${P.stockQty} > 0)::int`,
    })
    .from(P)
    .where(eq(P.status, "active"));
  return r!;
}

export function pageParam(v: string | string[] | undefined) {
  const n = Number(Array.isArray(v) ? v[0] : v);
  return Number.isInteger(n) && n > 0 ? n : 1;
}
export function str(v: string | string[] | undefined) {
  return (Array.isArray(v) ? v[0] : v)?.slice(0, 200) ?? "";
}
export function int(v: string | string[] | undefined) {
  const n = Number(str(v));
  return Number.isInteger(n) && n > 0 ? n : undefined;
}
