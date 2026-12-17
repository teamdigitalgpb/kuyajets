import "server-only";
import { and, asc, desc, eq, exists, gte, ilike, inArray, lte, ne, or, sql, type SQL } from "drizzle-orm";
import { connection } from "next/server";
import { cache } from "react";
import { db, schema } from "@/db";
import { stockStatus, type StockStatus } from "@/lib/stock-status";
import { getSettings } from "./settings";
import { fileUrl } from "./storage";

/**
 * Read-only queries for the PUBLIC website.
 *
 * These deliberately select only customer-safe columns. Cost price, storage
 * location, reserved counts, internal notes and anything else administrative
 * must never be added here.
 */
const { products: P, categories: C, brands: B, productImages: I, vehicleCompat: V } = schema;

export type PublicProduct = {
  id: number;
  slug: string;
  sku: string;
  name: string;
  description: string;
  price: number;
  available: number;
  status: StockStatus;
  brand: string | null;
  brandSlug: string | null;
  category: string;
  categorySlug: string;
  image: string | null;
  updatedAt: Date;
};

const availableExpr = sql<number>`(${P.stockQty} - ${P.reservedQty})`;

function cardColumns() {
  return {
    id: P.id,
    slug: P.slug,
    sku: P.sku,
    name: P.name,
    description: P.description,
    price: P.price,
    available: availableExpr,
    threshold: P.lowStockThreshold,
    brand: B.name,
    brandSlug: B.slug,
    category: C.name,
    categorySlug: C.slug,
    thumbKey: sql<string | null>`(select ${I.thumbKey} from ${I} where ${I.productId} = ${P.id} order by ${I.sortOrder}, ${I.id} limit 1)`,
    updatedAt: P.updatedAt,
  };
}

type CardRow = {
  id: number; slug: string; sku: string; name: string; description: string; price: string; available: number;
  threshold: number | null; brand: string | null; brandSlug: string | null; category: string; categorySlug: string;
  thumbKey: string | null; updatedAt: Date;
};

function toPublic(r: CardRow, defaultLow: number): PublicProduct {
  const available = Number(r.available);
  return {
    id: r.id,
    slug: r.slug,
    sku: r.sku,
    name: r.name,
    description: r.description,
    price: Number(r.price),
    available,
    status: stockStatus(available, r.threshold ?? defaultLow),
    brand: r.brand,
    brandSlug: r.brandSlug,
    category: r.category,
    categorySlug: r.categorySlug,
    image: r.thumbKey ? fileUrl(r.thumbKey) : null,
    updatedAt: r.updatedAt,
  };
}

/** Visible on the public site: active products in an active category. */
const visible = () => and(eq(P.status, "active"), eq(C.active, true));

const escapeLike = (s: string) => s.replace(/[\\%_]/g, (m) => "\\" + m);

export type CatalogQuery = {
  q?: string;
  category?: string;
  brand?: string;
  availability?: "in" | "all";
  min?: number;
  max?: number;
  sort?: "relevance" | "name" | "price-asc" | "price-desc" | "newest";
  page?: number;
};

export const PER_PAGE = 24;

export async function searchCatalog(q: CatalogQuery) {
  await connection();
  const { inventory } = await getSettings();
  const where: (SQL | undefined)[] = [visible()];

  const term = q.q?.trim().slice(0, 100);
  if (term) {
    const words = term.split(/\s+/).filter(Boolean).slice(0, 6);
    // Every word must match somewhere: name, SKU, brand, category or a compatible vehicle model.
    for (const w of words) {
      const like = `%${escapeLike(w)}%`;
      where.push(
        or(
          ilike(P.name, like),
          ilike(P.sku, like),
          ilike(B.name, like),
          ilike(C.name, like),
          exists(
            db
              .select({ one: sql`1` })
              .from(V)
              .where(and(eq(V.productId, P.id), or(ilike(V.model, like), ilike(V.make, like)))),
          ),
        ),
      );
    }
  }
  if (q.category) where.push(eq(C.slug, q.category));
  if (q.brand) where.push(eq(B.slug, q.brand));
  if (q.availability === "in") where.push(sql`${availableExpr} > 0`);
  if (q.min != null && Number.isFinite(q.min)) where.push(gte(P.price, String(q.min)));
  if (q.max != null && Number.isFinite(q.max)) where.push(lte(P.price, String(q.max)));

  const order =
    q.sort === "price-asc" ? [asc(P.price), asc(P.name)]
    : q.sort === "price-desc" ? [desc(P.price), asc(P.name)]
    : q.sort === "newest" ? [desc(P.createdAt)]
    : q.sort === "name" ? [asc(P.name)]
    : term
      ? [desc(sql`greatest(similarity(${P.name}, ${term}), similarity(${P.sku}, ${term}))`), asc(P.name)]
      : [desc(P.featured), desc(sql`${availableExpr} > 0`), asc(P.name)];

  const page = Math.max(1, Math.min(q.page ?? 1, 1000));
  const base = db.select(cardColumns()).from(P).innerJoin(C, eq(C.id, P.categoryId)).leftJoin(B, eq(B.id, P.brandId)).where(and(...where));
  const [rows, [{ total }]] = await Promise.all([
    base.orderBy(...order).limit(PER_PAGE).offset((page - 1) * PER_PAGE),
    db.select({ total: sql<number>`count(*)::int` }).from(P).innerJoin(C, eq(C.id, P.categoryId)).leftJoin(B, eq(B.id, P.brandId)).where(and(...where)),
  ]);
  return {
    products: (rows as CardRow[]).map((r) => toPublic(r, inventory.defaultLowStock)),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / PER_PAGE)),
  };
}

export async function featuredProducts(limit = 8) {
  await connection();
  const { inventory } = await getSettings();
  const rows = await db
    .select(cardColumns())
    .from(P)
    .innerJoin(C, eq(C.id, P.categoryId))
    .leftJoin(B, eq(B.id, P.brandId))
    .where(and(visible(), eq(P.featured, true)))
    .orderBy(desc(sql`${availableExpr} > 0`), asc(P.name))
    .limit(limit);
  return (rows as CardRow[]).map((r) => toPublic(r, inventory.defaultLowStock));
}

/** Categories that have at least one visible product, with counts. */
export const publicCategories = cache(async () => {
  await connection();
  return db
    .select({ id: C.id, name: C.name, slug: C.slug, description: C.description, count: sql<number>`count(${P.id})::int` })
    .from(C)
    .innerJoin(P, and(eq(P.categoryId, C.id), eq(P.status, "active")))
    .where(eq(C.active, true))
    .groupBy(C.id)
    .orderBy(asc(C.sortOrder), asc(C.name));
});

export const publicBrands = cache(async () => {
  await connection();
  return db
    .select({ name: B.name, slug: B.slug, count: sql<number>`count(${P.id})::int` })
    .from(B)
    .innerJoin(P, and(eq(P.brandId, B.id), eq(P.status, "active")))
    .innerJoin(C, and(eq(C.id, P.categoryId), eq(C.active, true)))
    .where(eq(B.active, true))
    .groupBy(B.id)
    .orderBy(desc(sql`count(${P.id})`), asc(B.name));
});

export async function productBySlug(slug: string) {
  await connection();
  const { inventory } = await getSettings();
  const [row] = await db
    .select({ ...cardColumns(), specs: P.specs, categoryId: P.categoryId })
    .from(P)
    .innerJoin(C, eq(C.id, P.categoryId))
    .leftJoin(B, eq(B.id, P.brandId))
    .where(and(eq(P.slug, slug), visible()));
  if (!row) return null;
  const [images, compat] = await Promise.all([
    db.select({ key: I.key, thumbKey: I.thumbKey, alt: I.alt, width: I.width, height: I.height }).from(I).where(eq(I.productId, row.id)).orderBy(asc(I.sortOrder), asc(I.id)),
    db.select({ type: V.vehicleType, make: V.make, model: V.model, yearFrom: V.yearFrom, yearTo: V.yearTo, notes: V.notes }).from(V).where(eq(V.productId, row.id)).orderBy(asc(V.make), asc(V.model)),
  ]);
  return {
    ...toPublic(row as CardRow, inventory.defaultLowStock),
    specs: row.specs,
    categoryId: row.categoryId,
    images: images.map((i) => ({ src: fileUrl(i.key), thumb: fileUrl(i.thumbKey), alt: i.alt, width: i.width, height: i.height })),
    compat,
  };
}

export async function relatedProducts(productId: number, categoryId: number, limit = 4) {
  const { inventory } = await getSettings();
  const rows = await db
    .select(cardColumns())
    .from(P)
    .innerJoin(C, eq(C.id, P.categoryId))
    .leftJoin(B, eq(B.id, P.brandId))
    .where(and(visible(), eq(P.categoryId, categoryId), ne(P.id, productId)))
    .orderBy(desc(sql`${availableExpr} > 0`), desc(P.featured), asc(P.name))
    .limit(limit);
  return (rows as CardRow[]).map((r) => toPublic(r, inventory.defaultLowStock));
}

/** For the inquiry form: a minimal, public-safe look-up by id. */
export async function productForInquiry(id: number) {
  const [p] = await db
    .select({ id: P.id, name: P.name, sku: P.sku, price: P.price, slug: P.slug })
    .from(P)
    .innerJoin(C, eq(C.id, P.categoryId))
    .where(and(eq(P.id, id), visible()));
  return p ?? null;
}

export async function sitemapEntries() {
  await connection();
  const [prods, cats] = await Promise.all([
    db.select({ slug: P.slug, updatedAt: P.updatedAt }).from(P).innerJoin(C, eq(C.id, P.categoryId)).where(visible()),
    db.select({ slug: C.slug }).from(C).where(eq(C.active, true)),
  ]);
  return { prods, cats };
}

export async function catalogStats() {
  await connection();
  const [r] = await db
    .select({ total: sql<number>`count(*)::int`, inStock: sql<number>`count(*) filter (where ${availableExpr} > 0)::int` })
    .from(P)
    .innerJoin(C, eq(C.id, P.categoryId))
    .where(visible());
  return r ?? { total: 0, inStock: 0 };
}

