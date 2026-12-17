import type { Metadata } from "next";
import Link from "next/link";
import { BarList, ColumnChart } from "@/components/admin/charts";
import { PageTitle, Panel, Stat, TableWrap } from "@/components/admin/ui";
import { SERIES_1 } from "@/lib/chart-colors";
import { num, peso } from "@/lib/format";
import { INQUIRY_SOURCE_LABEL, INQUIRY_STATUS_LABEL, INQUIRY_STATUSES } from "@/lib/inquiry-status";
import { can } from "@/lib/permissions";
import { inventorySummary } from "@/lib/server/admin-data";
import { inquiryFunnel, salesSummary, salesTrend, shortDay, topSelling } from "@/lib/server/analytics";
import { requireUser } from "@/lib/server/auth";

export const metadata: Metadata = { title: "Reports & analytics" };
const RANGES = [7, 30, 90, 365];

export default async function Reports({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireUser("reports.view");
  const sp = await searchParams;
  const days = RANGES.find((r) => String(r) === sp.days) ?? 30;
  const seeCost = can(user, "cost.view");
  const [trend, top, summary, funnel, inv] = await Promise.all([salesTrend(days), topSelling(days), salesSummary(days), inquiryFunnel(days), inventorySummary()]);
  const revenue = Number(summary.revenue);
  const profit = revenue - Number(summary.cost);
  const totalInq = funnel.reduce((a, r) => a + r.n, 0);
  const completed = funnel.filter((r) => r.status === "completed").reduce((a, r) => a + r.n, 0);
  const bySource = Object.entries(INQUIRY_SOURCE_LABEL).map(([k, l]) => ({ label: l, value: funnel.filter((r) => r.source === k).reduce((a, r) => a + r.n, 0) })).filter((r) => r.value);
  // Daily buckets for up to 90 days; longer ranges are summed by week to keep the chart readable.
  const weekly = days > 90;
  const labels: string[] = [], values: number[] = [];
  trend.days.forEach((d, i) => {
    if (!weekly || i % 7 === 0) { labels.push(shortDay(d)); values.push(0); }
    values[values.length - 1]! += trend.values[i]!;
  });

  const exports = [
    ["products", "Products & stock", "products.view"],
    ["movements", "Stock movements", "products.view"],
    ["sales", "Sales (one row per item)", "sales.view"],
    ["inquiries", "Inquiries", "inquiries.view"],
    ["customers", "Customers", "customers.view"],
  ] as const;

  return (
    <>
      <PageTitle title="Reports & analytics">
        Based only on what&rsquo;s recorded in this system: sales entered under Sales records and inquiries received here.
      </PageTitle>
      <nav aria-label="Period" className="mb-5 flex flex-wrap gap-2">
        {RANGES.map((r) => (
          <Link key={r} href={`/admin/reports?days=${r}`} aria-current={r === days ? "page" : undefined} className="abtn-ghost aria-[current=page]:border-ink aria-[current=page]:bg-ink aria-[current=page]:text-board">
            Last {r === 365 ? "12 months" : `${r} days`}
          </Link>
        ))}
      </nav>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Sales" value={num(summary.n)} />
        <Stat label="Revenue (after discounts)" value={peso(Math.round(revenue))} />
        {seeCost ? (
          <Stat label="Gross profit" value={peso(Math.round(profit))} note={summary.missing ? `${summary.missing} sold item lines have no cost price, so this is overstated` : revenue ? `${Math.round((profit / revenue) * 100)}% margin` : undefined} />
        ) : (
          <Stat label="Discounts given" value={peso(summary.discount)} />
        )}
        <Stat label="Inquiry → completed" value={totalInq ? `${Math.round((completed / totalInq) * 100)}%` : "—"} note={`${completed} of ${totalInq} inquiries`} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel title={`Revenue per ${weekly ? "week" : "day"} (₱)`} className="lg:col-span-2">
          <ColumnChart label={`Revenue per ${weekly ? "week" : "day"}`} labels={labels} series={[{ name: "Revenue", color: SERIES_1, values: values.map((v) => Math.round(v)) }]} />
        </Panel>
        <Panel title="Best sellers (units)">
          <BarList label="Best-selling products" rows={top.map((t) => ({ label: t.name, value: t.qty, href: t.id ? `/admin/products/${t.id}` : undefined, note: `· ${peso(t.revenue)}` }))} empty="No sales recorded in this period." />
        </Panel>
        <Panel title="Inquiries by status and source">
          <TableWrap>
            <table className="tbl">
              <tbody>
                {INQUIRY_STATUSES.map((s) => (
                  <tr key={s}><td>{INQUIRY_STATUS_LABEL[s]}</td><td className="num font-semibold">{funnel.filter((r) => r.status === s).reduce((a, r) => a + r.n, 0)}</td></tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
          <h3 className="mt-5 mb-2 font-sans text-base font-bold normal-case tracking-normal">Where inquiries came from</h3>
          <BarList label="Inquiries by source" rows={bySource} empty="No inquiries in this period." />
        </Panel>
        <Panel title="Inventory value now">
          <dl className="grid grid-cols-2 gap-2">
            <dt className="text-muted">Units in store</dt><dd className="text-right font-semibold">{num(inv.units)}</dd>
            <dt className="text-muted">At selling price</dt><dd className="text-right font-semibold">{peso(Math.round(Number(inv.retailValue)))}</dd>
            {seeCost && <><dt className="text-muted">At cost</dt><dd className="text-right font-semibold">{peso(Math.round(Number(inv.costValue)))}</dd></>}
            {seeCost && inv.missingCost > 0 && <dd className="col-span-2 text-sm text-muted">{inv.missingCost} products in stock have no cost price.</dd>}
          </dl>
        </Panel>
        <Panel title="Download data (CSV for Excel)">
          <ul className="grid gap-2">
            {exports.filter(([, , p]) => can(user, p)).map(([k, l]) => (
              <li key={k}><a href={`/admin/export/${k}${k === "sales" || k === "inquiries" ? `?days=${days}` : ""}`} className="font-semibold text-enamel underline">{l}</a></li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-muted">Also useful as an extra backup you can open in Excel.</p>
        </Panel>
      </div>
    </>
  );
}
