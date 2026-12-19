"use server";

import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import { formObject, run, UserError, type ActionResult } from "@/lib/server/action";
import { audit } from "@/lib/server/audit";
import { authorize } from "@/lib/server/auth";
import { slugify } from "@/lib/slug";
import { nameSchema } from "@/lib/validation/admin";

const kindSchema = z.enum(["category", "brand"]);

/** Create or update a category or brand. */
export async function saveTaxon(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const user = await authorize("catalog.manage");
    const raw = formObject(fd);
    const kind = kindSchema.parse(raw.kind);
    const d = nameSchema.parse(raw);
    const table = kind === "category" ? schema.categories : schema.brands;
    const values = kind === "category"
      ? { name: d.name, slug: slugify(d.name), description: d.description, sortOrder: d.sortOrder, active: d.active }
      : { name: d.name, slug: slugify(d.name), active: d.active };
    if (d.id) {
      await db.update(table).set(values).where(eq(table.id, d.id));
    } else {
      await db.insert(table).values(values as never);
    }
    await audit({ userId: user.id, action: `${kind}.${d.id ? "update" : "create"}`, entity: kind, entityId: d.id ?? null, summary: `${d.id ? "Updated" : "Added"} ${kind} ${d.name}` });
    revalidatePath("/", "layout");
    return { ok: true, message: `${kind === "category" ? "Category" : "Brand"} saved.` };
  });
}

/** Delete only when no product uses it; otherwise suggest hiding it. */
export async function deleteTaxon(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const user = await authorize("catalog.manage");
    const raw = formObject(fd);
    const kind = kindSchema.parse(raw.kind);
    const id = z.coerce.number().int().positive().parse(raw.id);
    const col = kind === "category" ? schema.products.categoryId : schema.products.brandId;
    const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.products).where(eq(col, id));
    if (n > 0) throw new UserError(`${n} product${n === 1 ? " uses" : "s use"} this ${kind}. Move them first, or untick “Show” to hide it.`);
    const table = kind === "category" ? schema.categories : schema.brands;
    const [row] = await db.delete(table).where(eq(table.id, id)).returning({ name: table.name });
    await audit({ userId: user.id, action: `${kind}.delete`, entity: kind, entityId: id, summary: `Deleted ${kind} ${row?.name}` });
    revalidatePath("/", "layout");
    return { ok: true, message: "Deleted." };
  });
}
