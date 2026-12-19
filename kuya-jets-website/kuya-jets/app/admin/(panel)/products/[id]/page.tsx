import { and, desc, eq, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/admin/client";
import { CompatManager } from "@/components/admin/CompatManager";
import { PhotoManager } from "@/components/admin/PhotoManager";
import { ProductForm } from "@/components/admin/ProductForm";
import { StockActions } from "@/components/admin/StockActions";
import { MovementTable } from "@/components/admin/MovementTable";
import { Notice, PageTitle, Panel, Pill, StockPill } from "@/components/admin/ui";
import { db, schema } from "@/db";
import { peso } from "@/lib/format";
import { can } from "@/lib/permissions";
import { allBrands, allCategories } from "@/lib/server/admin-data";
import { requireUser } from "@/lib/server/auth";
import { getSettings } from "@/lib/server/settings";
import { fileUrl } from "@/lib/server/storage";
import { stockStatus } from "@/lib/stock-status";
import { deleteProduct, setProductStatus } from "../actions";

export const metadata: Metadata = { title: "Product" };

type Params = Promise<{ id: string }>;
type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function ProductAdminPage({ params, searchParams }: { params: Params; searchParams: SP }) {
  const user = await requireUser("products.view");
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const sp = await searchParams;
  const [p] = await db.select().from(schema.products).where(eq(schema.products.id, id));
  if (!p) notFound();

  const [categories, brands, settings, images, compat, movements, [inq], [sold]] = await Promise.all([
    allCategories(),
    allBrands(),
    getSettings(),
    db.select().from(schema.productImages).where(eq(schema.productImages.productId, id)).orderBy(schema.productImages.sortOrder, schema.productImages.id),
    db.select().from(schema.vehicleCompat).where(eq(schema.vehicleCompat.productId, id)).orderBy(schema.vehicleCompat.make, schema.vehicleCompat.model),
    db
      .select({ m: schema.stockMovements, userName: schema.users.name })
      .from(schema.stockMovements)
      .leftJoin(schema.users, eq(schema.users.id, schema.stockMovements.userId))
      .where(eq(schema.stockMovements.productId, id))
      .orderBy(desc(schema.stockMovements.createdAt), desc(schema.stockMovements.id))
      .limit(10),
    db.select({ n: sql<number>`count(*)::int` }).from(schema.inquiries).where(eq(schema.inquiries.productId, id)),
    db
      .select({ qty: sql<number>`coalesce(sum(${schema.saleItems.qty}), 0)::int` })
      .from(schema.saleItems)
      .innerJoin(schema.sales, and(eq(schema.sales.id, schema.saleItems.saleId), eq(schema.sales.status, "completed")))
      .where(eq(schema.saleItems.productId, id)),
  ]);

  const canEdit = can(user, "products.edit");
  const canArchive = can(user, "products.archive");
  const seeCost = can(user, "cost.view");
  const threshold = p.lowStockThreshold ?? settings.inventory.defaultLowStock;
  const available = p.stockQty - p.reservedQty;
  const status = stockStatus(available, threshold, p.status === "active");

  return (
    <>
      <PageTitle
        title={p.name}
        back={{ href: "/admin/products", label: "Products" }}
        actions={
          <>
            {p.status === "active" && <Link href={`/products/${p.slug}`} target="_blank" className="abtn-ghost">View on website</Link>}
            <Link href={`/admin/stock-history?product=${p.id}`} className="abtn-ghost">Full stock history</Link>
          </>
        }
      >
        <span className="font-mono">{p.sku}</span> · {p.status === "active" ? "On the website" : p.status === "draft" ? "Draft (hidden)" : "Archived (hidden)"}
      </PageTitle>

      {sp.created && <Notice tone="good">Product added. You can now upload photos and list the vehicles it fits.</Notice>}
      {p.needsRecount && <Notice tone="warn">This item&rsquo;s stock looked wrong when it was imported. Count the shelf and use <strong>Count</strong> to confirm the real number.</Notice>}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="order-2 grid min-w-0 grid-cols-1 gap-6 xl:order-1">
          {canEdit ? (
            <ProductForm
              product={{ ...p, costPrice: seeCost ? p.costPrice : null }}
              categories={categories}
              brands={brands}
              canCost={seeCost}
              canArchive={canArchive}
              defaultLowStock={settings.inventory.defaultLowStock}
            />
          ) : (
            <Panel title="Details">
              <dl className="grid gap-3 sm:grid-cols-2">
                <div><dt className="text-sm text-muted">Category</dt><dd>{categories.find((c) => c.id === p.categoryId)?.name}</dd></div>
                <div><dt className="text-sm text-muted">Brand</dt><dd>{brands.find((b) => b.id === p.brandId)?.name ?? "—"}</dd></div>
                <div><dt className="text-sm text-muted">Price</dt><dd>{peso(p.price)}</dd></div>
                <div><dt className="text-sm text-muted">Location</dt><dd>{p.storageLocation || "—"}</dd></div>
                <div className="sm:col-span-2"><dt className="text-sm text-muted">Description</dt><dd className="whitespace-pre-line">{p.description || "—"}</dd></div>
              </dl>
            </Panel>
          )}
          <Panel title="Photos">
            <PhotoManager productId={p.id} canEdit={canEdit} images={images.map((i) => ({ id: i.id, thumb: fileUrl(i.thumbKey), alt: i.alt }))} />
          </Panel>
          <Panel title="Vehicle compatibility">
            <CompatManager productId={p.id} canEdit={canEdit} rows={compat} />
          </Panel>
          <Panel title="Recent stock movements" actions={<Link href={`/admin/stock-history?product=${p.id}`} className="text-sm font-semibold text-enamel underline">See all</Link>}>
            <MovementTable rows={movements.map((r) => ({ ...r.m, userName: r.userName, productName: null, sku: null }))} showProduct={false} />
          </Panel>
        </div>

        <aside className="order-1 grid min-w-0 grid-cols-1 content-start gap-4 xl:order-2">
          <Panel title="Stock">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="font-display text-6xl font-black leading-none">{p.stockQty}</p>
                <p className="text-sm text-muted">in the store</p>
              </div>
              <div className="grid justify-items-end gap-1">
                <StockPill status={status} />
                {p.featured && <Pill tone="info">Featured</Pill>}
              </div>
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
              <dt className="text-muted">Reserved for customers</dt><dd className="text-right font-semibold">{p.reservedQty}</dd>
              <dt className="text-muted">Available to sell</dt><dd className="text-right font-semibold">{available}</dd>
              <dt className="text-muted">Low-stock alert at</dt><dd className="text-right font-semibold">{threshold}{p.lowStockThreshold == null && " (default)"}</dd>
              <dt className="text-muted">Selling price</dt><dd className="text-right font-semibold">{peso(p.price)}</dd>
              {seeCost && <><dt className="text-muted">Cost price</dt><dd className="text-right font-semibold">{p.costPrice ? peso(p.costPrice) : "—"}</dd></>}
              {seeCost && p.costPrice && Number(p.price) > 0 && <><dt className="text-muted">Margin</dt><dd className="text-right font-semibold">{Math.round(((Number(p.price) - Number(p.costPrice)) / Number(p.price)) * 100)}%</dd></>}
              <dt className="text-muted">Sold (all time)</dt><dd className="text-right font-semibold">{sold?.qty ?? 0}</dd>
              <dt className="text-muted">Inquiries</dt><dd className="text-right font-semibold"><Link href={`/admin/inquiries?product=${p.id}`} className="underline">{inq?.n ?? 0}</Link></dd>
            </dl>
            <div className="mt-4 border-t border-rule pt-4">
              <StockActions product={p} canMove={can(user, "stock.move")} canAdjust={can(user, "stock.adjust")} size="md" />
              {can(user, "sales.record") && <Link href={`/admin/sales/new?product=${p.id}`} className="abtn-primary mt-2 w-full">Record a sale of this item</Link>}
            </div>
          </Panel>

          {canArchive && (
            <Panel title="Archive or delete">
              <div className="grid gap-3 text-sm">
                {p.status === "archived" ? (
                  <ActionButton action={setProductStatus} fields={{ id: p.id, status: "active" }} label="Restore to website" className="abtn-ghost" />
                ) : (
                  <>
                    <p className="text-muted">Archiving hides the product everywhere but keeps its sales and stock history.</p>
                    <ActionButton action={setProductStatus} fields={{ id: p.id, status: "archived" }} label="Archive" confirm="Archive this product?" className="abtn-ghost" />
                  </>
                )}
                <p className="text-muted">Delete is only possible for products that were never sold or moved.</p>
                <ActionButton action={deleteProduct} fields={{ id: p.id }} label="Delete permanently" confirm="Delete for good?" className="abtn-danger" />
              </div>
            </Panel>
          )}
        </aside>
      </div>
    </>
  );
}
