import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { AdminPagination } from "@/components/admin/AdminPagination";
import { ActionButton } from "@/components/admin/client";
import { ProductFilters } from "@/components/admin/ProductFilters";
import { publishDrafts } from "./actions";
import { Empty, Notice, PageTitle, Pill, StockPill, TableWrap } from "@/components/admin/ui";
import { peso } from "@/lib/format";
import { can } from "@/lib/permissions";
import { adminProducts, allBrands, allCategories, int, pageParam, str } from "@/lib/server/admin-data";
import { requireUser } from "@/lib/server/auth";

export const metadata: Metadata = { title: "Products" };
type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function ProductsAdmin({ searchParams }: { searchParams: SP }) {
  const user = await requireUser("products.view");
  const sp = await searchParams;
  const [data, categories, brands] = await Promise.all([
    adminProducts({
      q: str(sp.q),
      category: int(sp.category),
      brand: int(sp.brand),
      status: (["draft", "archived", "all"] as const).find((s) => s === str(sp.status)) ?? "active",
      stock: (["low", "out", "recount", "reserved"] as const).find((s) => s === str(sp.stock)),
      sort: (["stock", "updated", "price"] as const).find((s) => s === str(sp.sort)),
      page: pageParam(sp.page),
    }),
    allCategories(),
    allBrands(),
  ]);
  const seeCost = can(user, "cost.view");

  return (
    <>
      <PageTitle title="Products" actions={can(user, "products.edit") && <Link href="/admin/products/new" className="abtn-primary">Add product</Link>}>
        Everything in the catalog. Only <strong>Active</strong> products show on the website.
      </PageTitle>
      {sp.deleted && <Notice tone="good">Product deleted.</Notice>}
      <ProductFilters sp={sp} categories={categories} brands={brands} />
      {str(sp.status) === "draft" && data.total > 0 && can(user, "products.edit") && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-[3px] border-2 border-ink/15 bg-board p-3 text-sm">
          <span>Drafts are hidden from customers. Drafts with a price of ₱0 stay hidden.</span>
          <ActionButton action={publishDrafts} fields={int(sp.category) ? { category: int(sp.category)! } : {}} label={int(sp.category) ? "Publish all priced drafts in this category" : "Publish all priced drafts"} confirm="Put them on the website?" className="abtn-primary" />
        </div>
      )}
      {data.rows.length ? (
        <TableWrap>
          <table className="tbl min-w-[860px]">
            <thead>
              <tr>
                <th>Product</th>
                <th>Category</th>
                <th className="num">Price</th>
                {seeCost && <th className="num">Cost</th>}
                <th className="num">In stock</th>
                <th>Availability</th>
                <th>Location</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((p) => (
                <tr key={p.id}>
                  <td>
                    <div className="flex items-center gap-3">
                      <div className="relative size-11 shrink-0 overflow-hidden rounded-[3px] border border-rule bg-whitewash">
                        {p.thumb && <Image src={p.thumb} alt="" fill sizes="44px" className="object-cover" />}
                      </div>
                      <div className="min-w-0">
                        <Link href={`/admin/products/${p.id}`} className="font-semibold hover:text-enamel hover:underline">{p.name}</Link>
                        <p className="text-sm text-muted">
                          <span className="font-mono">{p.sku}</span>
                          {p.brand && ` · ${p.brand}`}
                          {p.status !== "active" && <> · <Pill tone="warn">{p.status === "draft" ? "Draft" : "Archived"}</Pill></>}
                          {p.featured && <> · <Pill tone="info">Featured</Pill></>}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td>{p.category}</td>
                  <td className="num">{peso(p.price)}</td>
                  {seeCost && <td className="num">{p.costPrice ? peso(p.costPrice) : <span className="text-muted">—</span>}</td>}
                  <td className="num font-semibold">
                    {p.stockQty}
                    {p.reservedQty > 0 && <span className="block text-xs font-normal text-muted">{p.reservedQty} reserved</span>}
                  </td>
                  <td>
                    <StockPill status={p.stock} />
                    {p.needsRecount && <span className="mt-1 block"><Pill tone="bad">Recount</Pill></span>}
                  </td>
                  <td className="text-muted">{p.storageLocation}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      ) : (
        <Empty title="No products match" action={can(user, "products.edit") && <Link href="/admin/products/new" className="abtn-primary">Add a product</Link>}>
          Clear the filters, or add the product if it isn&rsquo;t in the system yet.
        </Empty>
      )}
      <AdminPagination page={data.page} pages={data.pages} total={data.total} params={sp} basePath="/admin/products" noun="products" />
    </>
  );
}
