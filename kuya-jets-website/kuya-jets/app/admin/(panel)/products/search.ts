"use server";

import { and, asc, eq, ilike, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { authorize } from "@/lib/server/auth";
import { escapeLike } from "@/lib/server/admin-data";

export type PickerProduct = { id: number; name: string; sku: string; price: string; stockQty: number; reservedQty: number };

/** Product look-up for the sale and inquiry forms (signed-in staff only). */
export async function searchProducts(q: string): Promise<PickerProduct[]> {
  await authorize("products.view");
  const term = q.trim().slice(0, 60);
  if (!term) return [];
  const P = schema.products;
  const words = term.split(/\s+/).slice(0, 5);
  return db
    .select({ id: P.id, name: P.name, sku: P.sku, price: P.price, stockQty: P.stockQty, reservedQty: P.reservedQty })
    .from(P)
    .where(and(eq(P.status, "active"), ...words.map((w) => or(ilike(P.name, `%${escapeLike(w)}%`), ilike(P.sku, `%${escapeLike(w)}%`)))))
    .orderBy(sql`case when upper(${P.sku}) = upper(${term}) then 0 else 1 end`, asc(P.name))
    .limit(12);
}
