import { asc, eq, sql } from "drizzle-orm";
import type { Metadata } from "next";
import { TaxonManager } from "@/components/admin/TaxonManager";
import { PageTitle } from "@/components/admin/ui";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/server/auth";

export const metadata: Metadata = { title: "Brands" };

export default async function Brands() {
  await requireUser("catalog.manage");
  const rows = await db
    .select({ id: schema.brands.id, name: schema.brands.name, active: schema.brands.active, count: sql<number>`count(${schema.products.id})::int` })
    .from(schema.brands)
    .leftJoin(schema.products, eq(schema.products.brandId, schema.brands.id))
    .groupBy(schema.brands.id)
    .orderBy(asc(schema.brands.name));
  return (
    <>
      <PageTitle title="Brands">Brands customers can filter by on the website. Hidden brands don&rsquo;t appear in the filter.</PageTitle>
      <TaxonManager kind="brand" rows={rows} />
    </>
  );
}
