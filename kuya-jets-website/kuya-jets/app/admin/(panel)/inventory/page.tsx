import type { Metadata } from "next";
import Link from "next/link";
import { AdminPagination } from "@/components/admin/AdminPagination";
import { ProductFilters } from "@/components/admin/ProductFilters";
import { StockActions } from "@/components/admin/StockActions";
import { Empty, PageTitle, Pill, Stat, StockPill, TableWrap } from "@/components/admin/ui";
import { num, peso } from "@/lib/format";
import { can } from "@/lib/permissions";
import { adminProducts, allBrands, allCategories, int, inventorySummary, pageParam, str } from "@/lib/server/admin-data";
import { requireUser } from "@/lib/server/auth";

export const metadata: Metadata = { title: "Inventory" };
type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function InventoryPage({ searchParams }: { searchParams: SP }) {
  const user = await requireUser("products.view");
  const sp = await searchParams;
  const [data, sum, categories, brands] = await Promise.all([
    adminProducts({
      q: str(sp.q),
      category: int(sp.category),
      brand: int(sp.brand),
      status: "active",
      stock: (["low", "out", "recount", "reserved"] as const).find((s) => s === str(sp.stock)),
      sort: (["stock", "updated", "price"] as const).find((s) => s === str(sp.sort)) ?? (str(sp.sort) === "" && !sp.q ? "stock" : undefined),
      page: pageParam(sp.page),
    }),
    inventorySummary(),
    allCategories(),
    allBrands(),
  ]);
  const canMove = can(user, "stock.move");
  const canAdjust = can(user, "stock.adjust");
  const seeCost = can(user, "cost.view");

  return (
    <>
      <PageTitle title="Inventory">Stock on hand for products on the website. Use <strong>Stock in</strong> for deliveries, <strong>Stock out</strong> for damage or repairs, and <strong>Count</strong> to correct a number after counting the shelf.</PageTitle>
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Stat label="Products" value={num(sum.products)} />
        <Stat label="Units in store" value={num(sum.units)} note={sum.reserved ? `${num(sum.reserved)} reserved` : undefined} />
        <Stat label="Low stock" value={num(sum.low)} tone={sum.low ? "warn" : "plain"} href="/admin/inventory?stock=low" />
        <Stat label="Out of stock" value={num(sum.out)} tone={sum.out ? "bad" : "plain"} href="/admin/inventory?stock=out" />
        <Stat label="Needs recount" value={num(sum.recount)} tone={sum.recount ? "warn" : "plain"} href="/admin/inventory?stock=recount" />
        {seeCost ? (
          Number(sum.costValue) > 0 ? (
            <Stat label="Stock value at cost" value={peso(Math.round(Number(sum.costValue)))} note={`${peso(Math.round(Number(sum.retailValue)))} at selling price${sum.missingCost ? ` · ${num(sum.missingCost)} items in stock have no cost price` : ""}`} />
          ) : (
            <Stat label="Stock value at selling price" value={peso(Math.round(Number(sum.retailValue)))} note="Add cost prices to products to see the value at cost." />
          )
        ) : (
          <Stat label="Reserved units" value={num(sum.reserved)} href="/admin/inventory?stock=reserved" />
        )}
      </div>

      <ProductFilters sp={sp} categories={categories} brands={brands} showStatus={false} />
      {data.rows.length ? (
        <TableWrap>
          <table className="tbl min-w-[900px]">
            <thead>
              <tr><th>Product</th><th>Location</th><th className="num">In stock</th><th className="num">Reserved</th><th className="num">Available</th><th className="num">Alert at</th><th>Status</th><th>Update stock</th></tr>
            </thead>
            <tbody>
              {data.rows.map((p) => (
                <tr key={p.id}>
                  <td>
                    <Link href={`/admin/products/${p.id}`} className="font-semibold hover:text-enamel hover:underline">{p.name}</Link>
                    <span className="block text-sm text-muted"><span className="font-mono">{p.sku}</span> · {p.category}</span>
                  </td>
                  <td className="text-muted">{p.storageLocation || "—"}</td>
                  <td className="num text-lg font-bold">{p.stockQty}</td>
                  <td className="num">{p.reservedQty || "—"}</td>
                  <td className="num font-semibold">{p.available}</td>
                  <td className="num text-muted">{p.thresholdUsed}</td>
                  <td><StockPill status={p.stock} />{p.needsRecount && <span className="mt-1 block"><Pill tone="bad">Recount</Pill></span>}</td>
                  <td><StockActions product={p} canMove={canMove} canAdjust={canAdjust} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      ) : (
        <Empty title="Nothing here">No active products match these filters.</Empty>
      )}
      <AdminPagination page={data.page} pages={data.pages} total={data.total} params={sp} basePath="/admin/inventory" noun="products" />
    </>
  );
}
