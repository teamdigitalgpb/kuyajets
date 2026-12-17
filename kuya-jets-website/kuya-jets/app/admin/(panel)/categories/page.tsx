import { asc, eq, sql } from "drizzle-orm";
import type { Metadata } from "next";
import { TaxonManager } from "@/components/admin/TaxonManager";
import { PageTitle } from "@/components/admin/ui";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/server/auth";

export const metadata: Metadata = { title: "Categories" };

export default async function Categories() {
  await requireUser("catalog.manage");
  const rows = await db
    .select({ id: schema.categories.id, name: schema.categories.name, description: schema.categories.description, sortOrder: schema.categories.sortOrder, active: schema.categories.active, count: sql<number>`count(${schema.products.id})::int` })
    .from(schema.categories)
    .leftJoin(schema.products, eq(schema.products.categoryId, schema.categories.id))
    .groupBy(schema.categories.id)
    .orderBy(asc(schema.categories.sortOrder), asc(schema.categories.name));
  return (
    <>
      <PageTitle title="Categories">Categories group products on the website. Untick <strong>Show</strong> to hide a category and its products from the website without deleting anything. Lower order numbers come first.</PageTitle>
      <TaxonManager kind="category" rows={rows} />
    </>
  );
}
