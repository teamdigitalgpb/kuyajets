"use server";

import { and, eq, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, schema } from "@/db";
import { can } from "@/lib/permissions";
import { formObject, run, UserError, type ActionResult } from "@/lib/server/action";
import { audit } from "@/lib/server/audit";
import { authorize } from "@/lib/server/auth";
import { processProductImage } from "@/lib/server/images";
import { deleteFile } from "@/lib/server/storage";
import { slugify } from "@/lib/slug";
import { compatSchema, parseSpecs, productSchema } from "@/lib/validation/admin";

const P = schema.products;
const refresh = () => revalidatePath("/", "layout");

async function uniqueSlug(base: string, exceptId?: number) {
  let slug = slugify(base);
  for (let i = 2; ; i++) {
    const [hit] = await db.select({ id: P.id }).from(P).where(and(eq(P.slug, slug), exceptId ? ne(P.id, exceptId) : undefined));
    if (!hit) return slug;
    slug = `${slugify(base)}-${i}`;
  }
}

export async function saveProduct(_prev: ActionResult<{ id: number }>, fd: FormData): Promise<ActionResult<{ id: number }>> {
  const res = await run<{ id: number }>(async () => {
    const user = await authorize("products.edit");
    const d = productSchema.parse(formObject(fd));
    const seeCost = can(user, "cost.view");

    // Duplicate SKU check with a friendly message (the unique index is the real guard).
    const [dupe] = await db.select({ id: P.id, name: P.name }).from(P).where(and(eq(P.sku, d.sku), d.id ? ne(P.id, d.id) : undefined));
    if (dupe) throw new UserError("That SKU is already used.", { sku: `Already used by “${dupe.name}”.` });

    let brandId = d.brandId ?? null;
    if (d.newBrand) {
      const [existing] = await db.select().from(schema.brands).where(sql`lower(${schema.brands.name}) = lower(${d.newBrand})`);
      brandId = existing?.id ?? (await db.insert(schema.brands).values({ name: d.newBrand, slug: slugify(d.newBrand) }).onConflictDoNothing().returning())[0]?.id ?? null;
    }

    const values = {
      sku: d.sku,
      name: d.name,
      categoryId: d.categoryId,
      brandId,
      description: d.description,
      specs: parseSpecs(d.specs),
      price: d.price.toFixed(2),
      lowStockThreshold: d.lowStockThreshold,
      storageLocation: d.storageLocation,
      status: d.status,
      featured: d.featured,
      updatedBy: user.id,
      ...(seeCost ? { costPrice: d.costPrice == null ? null : d.costPrice.toFixed(2) } : {}),
    };

    if (d.id) {
      const [before] = await db.select().from(P).where(eq(P.id, d.id));
      if (!before) throw new UserError("That product no longer exists.");
      if (d.status === "archived" && before.status !== "archived" && !can(user, "products.archive")) {
        throw new UserError("You don't have permission to archive products.");
      }
      const slug = before.name === d.name && before.sku === d.sku ? before.slug : await uniqueSlug(`${d.name}-${d.sku}`, d.id);
      await db.update(P).set({ ...values, slug }).where(eq(P.id, d.id));
      const changes: Record<string, [unknown, unknown]> = {};
      for (const k of ["sku", "name", "price", "status", "categoryId", "brandId", "lowStockThreshold", "storageLocation", "featured"] as const) {
        const a = before[k], b = (values as Record<string, unknown>)[k];
        if (String(a ?? "") !== String(b ?? "")) changes[k] = [a, b];
      }
      if (seeCost && String(before.costPrice ?? "") !== String(values.costPrice ?? "")) changes.costPrice = [before.costPrice, values.costPrice];
      await audit({
        userId: user.id, action: "product.update", entity: "product", entityId: d.id,
        summary: changes.price ? `Changed price of ${d.name} from ₱${before.price} to ₱${values.price}` : `Updated ${d.name}`,
        details: changes,
      });
      refresh();
      return { ok: true, message: "Product saved.", data: { id: d.id } };
    }

    const id = await db.transaction(async (tx) => {
      const [p] = await tx.insert(P).values({ ...values, slug: await uniqueSlug(`${d.name}-${d.sku}`), stockQty: d.initialStock ?? 0, createdBy: user.id }).returning({ id: P.id });
      if (d.initialStock) {
        await tx.insert(schema.stockMovements).values({ productId: p!.id, type: "initial", qtyChange: d.initialStock, prevQty: 0, newQty: d.initialStock, reason: "Opening stock when the product was added", userId: user.id });
      }
      return p!.id;
    });
    await audit({ userId: user.id, action: "product.create", entity: "product", entityId: id, summary: `Added ${d.name} (${d.sku})` });
    refresh();
    return { ok: true, message: "Product added.", data: { id } };
  });
  if (res?.ok && !formObject(fd).id && res.data) redirect(`/admin/products/${res.data.id}?created=1`);
  return res;
}

const idSchema = z.object({ id: z.coerce.number().int().positive() });

export async function setProductStatus(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const user = await authorize("products.archive");
    const { id } = idSchema.parse(formObject(fd));
    const status = z.enum(["active", "archived"]).parse(fd.get("status"));
    const [p] = await db.update(P).set({ status, updatedBy: user.id }).where(eq(P.id, id)).returning({ name: P.name });
    if (!p) throw new UserError("Product not found.");
    await audit({ userId: user.id, action: status === "archived" ? "product.archive" : "product.restore", entity: "product", entityId: id, summary: `${status === "archived" ? "Archived" : "Restored"} ${p.name}` });
    refresh();
    return { ok: true, message: status === "archived" ? "Archived. It's hidden from the website but its history is kept." : "Restored to the website." };
  });
}

/** Puts every draft that has a price on the website at once (e.g. after the spreadsheet import), optionally one category only. */
export async function publishDrafts(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const user = await authorize("products.edit");
    const category = z.coerce.number().int().positive().optional().catch(undefined).parse(fd.get("category") || undefined);
    const rows = await db
      .update(P)
      .set({ status: "active", updatedBy: user.id, updatedAt: new Date() })
      .where(and(eq(P.status, "draft"), sql`${P.price} > 0`, category ? eq(P.categoryId, category) : undefined))
      .returning({ id: P.id });
    await audit({ userId: user.id, action: "product.publish_drafts", entity: "product", summary: `Put ${rows.length} draft product(s) on the website${category ? ` (category #${category})` : ""}` });
    refresh();
    return { ok: true, message: rows.length ? `${rows.length} product(s) are now on the website.` : "No priced drafts to publish." };
  });
}

/** Permanent delete is only allowed for products with no sales and no stock history beyond the opening count. */
export async function deleteProduct(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  const res = await run(async () => {
    const user = await authorize("products.archive");
    const { id } = idSchema.parse(formObject(fd));
    const [p] = await db.select().from(P).where(eq(P.id, id));
    if (!p) throw new UserError("Product not found.");
    const [{ n }] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(schema.stockMovements)
      .where(and(eq(schema.stockMovements.productId, id), ne(schema.stockMovements.type, "initial")));
    const [{ s }] = await db.select({ s: sql<number>`count(*)::int` }).from(schema.saleItems).where(eq(schema.saleItems.productId, id));
    if (n > 0 || s > 0) throw new UserError("This product has stock or sales history, so it can only be archived (history must stay accurate).");
    const imgs = await db.select().from(schema.productImages).where(eq(schema.productImages.productId, id));
    await db.delete(P).where(eq(P.id, id));
    for (const i of imgs) await Promise.all([deleteFile(i.key), deleteFile(i.thumbKey)]);
    await audit({ userId: user.id, action: "product.delete", entity: "product", entityId: id, summary: `Deleted ${p.name} (${p.sku})`, details: { sku: p.sku, name: p.name } });
    refresh();
    return { ok: true };
  });
  if (res?.ok) redirect("/admin/products?deleted=1");
  return res;
}

/* ───── Photos ───── */

export async function uploadImages(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const user = await authorize("products.edit");
    const { id } = idSchema.parse({ id: fd.get("productId") });
    const files = fd.getAll("photos").filter((f): f is File => f instanceof File && f.size > 0);
    if (!files.length) throw new UserError("Choose one or more photos.");
    if (files.length > 8) throw new UserError("Upload at most 8 photos at a time.");
    const [p] = await db.select({ name: P.name }).from(P).where(eq(P.id, id));
    if (!p) throw new UserError("Product not found.");
    const [{ max }] = await db.select({ max: sql<number>`coalesce(max(${schema.productImages.sortOrder}), -1)::int` }).from(schema.productImages).where(eq(schema.productImages.productId, id));
    let order = max + 1;
    for (const f of files) {
      const img = await processProductImage(f, id);
      await db.insert(schema.productImages).values({ productId: id, ...img, alt: p.name, sortOrder: order++ });
    }
    await db.update(P).set({ updatedAt: new Date() }).where(eq(P.id, id));
    await audit({ userId: user.id, action: "product.photo_add", entity: "product", entityId: id, summary: `Added ${files.length} photo(s) to ${p.name}` });
    refresh();
    return { ok: true, message: files.length === 1 ? "Photo added." : `${files.length} photos added.` };
  });
}

export async function deleteImage(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const user = await authorize("products.edit");
    const { id } = idSchema.parse(formObject(fd));
    const [img] = await db.delete(schema.productImages).where(eq(schema.productImages.id, id)).returning();
    if (!img) throw new UserError("Photo not found.");
    await Promise.all([deleteFile(img.key), deleteFile(img.thumbKey)]);
    await audit({ userId: user.id, action: "product.photo_delete", entity: "product", entityId: img.productId, summary: "Removed a photo" });
    refresh();
    return { ok: true, message: "Photo removed." };
  });
}

export async function makeMainImage(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    await authorize("products.edit");
    const { id } = idSchema.parse(formObject(fd));
    const [img] = await db.select().from(schema.productImages).where(eq(schema.productImages.id, id));
    if (!img) throw new UserError("Photo not found.");
    await db.update(schema.productImages).set({ sortOrder: sql`${schema.productImages.sortOrder} + 1` }).where(eq(schema.productImages.productId, img.productId));
    await db.update(schema.productImages).set({ sortOrder: 0 }).where(eq(schema.productImages.id, id));
    refresh();
    return { ok: true, message: "Main photo changed." };
  });
}

export async function updateImageAlt(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    await authorize("products.edit");
    const d = z.object({ id: z.coerce.number().int().positive(), alt: z.string().trim().max(200) }).parse(formObject(fd));
    await db.update(schema.productImages).set({ alt: d.alt }).where(eq(schema.productImages.id, d.id));
    refresh();
    return { ok: true, message: "Photo description saved." };
  });
}

/* ───── Vehicle compatibility ───── */

export async function addCompat(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const user = await authorize("products.edit");
    const d = compatSchema.parse(formObject(fd));
    await db.insert(schema.vehicleCompat).values(d);
    await audit({ userId: user.id, action: "product.compat_add", entity: "product", entityId: d.productId, summary: `Added fit: ${d.make} ${d.model}` });
    refresh();
    return { ok: true, message: "Vehicle added." };
  });
}

export async function removeCompat(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const user = await authorize("products.edit");
    const { id } = idSchema.parse(formObject(fd));
    const [c] = await db.delete(schema.vehicleCompat).where(eq(schema.vehicleCompat.id, id)).returning();
    if (c) await audit({ userId: user.id, action: "product.compat_remove", entity: "product", entityId: c.productId, summary: `Removed fit: ${c.make} ${c.model}` });
    refresh();
    return { ok: true, message: "Vehicle removed." };
  });
}
