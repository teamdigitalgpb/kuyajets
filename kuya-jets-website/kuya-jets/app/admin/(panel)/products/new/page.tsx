import type { Metadata } from "next";
import Link from "next/link";
import { ProductForm } from "@/components/admin/ProductForm";
import { Empty, PageTitle } from "@/components/admin/ui";
import { can } from "@/lib/permissions";
import { allBrands, allCategories } from "@/lib/server/admin-data";
import { requireUser } from "@/lib/server/auth";
import { getSettings } from "@/lib/server/settings";

export const metadata: Metadata = { title: "Add product" };

export default async function NewProduct() {
  const user = await requireUser("products.edit");
  const [categories, brands, settings] = await Promise.all([allCategories(), allBrands(), getSettings()]);
  return (
    <>
      <PageTitle title="Add product" back={{ href: "/admin/products", label: "Products" }} />
      {categories.length ? (
        <ProductForm categories={categories} brands={brands} canCost={can(user, "cost.view")} canArchive={can(user, "products.archive")} defaultLowStock={settings.inventory.defaultLowStock} />
      ) : (
        <Empty title="Add a category first" action={<Link href="/admin/categories" className="abtn-primary">Go to categories</Link>}>Every product belongs to a category.</Empty>
      )}
    </>
  );
}
