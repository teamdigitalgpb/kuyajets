import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { VoidSaleForm } from "@/components/admin/VoidSaleForm";
import { paymentLabel } from "@/lib/payment";
import { Notice, PageTitle, Panel, Pill, TableWrap } from "@/components/admin/ui";
import { db, schema } from "@/db";
import { dateTime, peso } from "@/lib/format";
import { inquiryRef } from "@/lib/inquiry-status";
import { can } from "@/lib/permissions";
import { requireUser } from "@/lib/server/auth";

export const metadata: Metadata = { title: "Sale" };

export default async function SalePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireUser("sales.view");
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const sp = await searchParams;
  const [s] = await db.select({ s: schema.sales, by: schema.users.name }).from(schema.sales).leftJoin(schema.users, eq(schema.users.id, schema.sales.userId)).where(eq(schema.sales.id, id));
  if (!s) notFound();
  const sale = s.s;
  const items = await db.select().from(schema.saleItems).where(eq(schema.saleItems.saleId, id));
  const seeCost = can(user, "cost.view");
  const cost = items.reduce((a, i) => a + (i.unitCost ? Number(i.unitCost) * i.qty : 0), 0);
  const missingCost = items.some((i) => !i.unitCost);

  return (
    <>
      <PageTitle title={sale.refNo} back={{ href: "/admin/sales", label: "Sales records" }} actions={sale.status === "void" ? <Pill tone="bad">Voided</Pill> : <Pill tone="good">Completed</Pill>}>
        {dateTime(sale.soldAt)} · recorded by {s.by ?? "—"} · {paymentLabel(sale.paymentMethod)}
      </PageTitle>
      {sp.created && <Notice tone="good">Sale saved and stock updated.</Notice>}
      {sale.status === "void" && <Notice tone="bad">Voided {dateTime(sale.voidedAt)}: {sale.voidReason}. Items were returned to stock.</Notice>}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Panel title="Items">
          <TableWrap>
            <table className="tbl min-w-[520px]">
              <thead><tr><th>Item</th><th className="num">Qty</th><th className="num">Price</th>{seeCost && <th className="num">Cost</th>}<th className="num">Total</th></tr></thead>
              <tbody>
                {items.map((i) => (
                  <tr key={i.id}>
                    <td>{i.productId ? <Link href={`/admin/products/${i.productId}`} className="font-semibold hover:underline">{i.name}</Link> : i.name}<span className="block font-mono text-xs text-muted">{i.sku}</span></td>
                    <td className="num">{i.qty}</td>
                    <td className="num">{peso(i.unitPrice)}</td>
                    {seeCost && <td className="num">{i.unitCost ? peso(i.unitCost) : "—"}</td>}
                    <td className="num font-semibold">{peso(i.lineTotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
          <dl className="ml-auto mt-4 grid max-w-xs grid-cols-2 gap-1 text-right">
            <dt className="text-muted">Subtotal</dt><dd>{peso(sale.subtotal)}</dd>
            <dt className="text-muted">Discount</dt><dd>{peso(sale.discount)}</dd>
            <dt className="font-bold">Total</dt><dd className="text-xl font-bold">{peso(sale.total)}</dd>
            {seeCost && !missingCost && <><dt className="text-muted">Gross profit</dt><dd>{peso(Number(sale.total) - cost)}</dd></>}
          </dl>
        </Panel>
        <aside className="grid content-start gap-4">
          <Panel title="Customer">
            {sale.customerId ? <Link href={`/admin/customers/${sale.customerId}`} className="font-semibold underline">{sale.customerName || "Customer"}</Link> : <p>{sale.customerName || <span className="text-muted">Walk-in, not recorded</span>}</p>}
            {sale.inquiryId && <p className="mt-2 text-sm">From inquiry <Link href={`/admin/inquiries/${sale.inquiryId}`} className="text-enamel underline">{inquiryRef(sale.inquiryId)}</Link></p>}
            {sale.notes && <p className="mt-2 text-sm text-muted">{sale.notes}</p>}
          </Panel>
          {sale.status === "completed" && can(user, "sales.void") && (
            <Panel title="Void this sale">
              <p className="mb-3 text-sm text-muted">Use for mistakes or full returns. All items go back into stock and the sale is excluded from reports.</p>
              <VoidSaleForm id={sale.id} />
            </Panel>
          )}
        </aside>
      </div>
    </>
  );
}
