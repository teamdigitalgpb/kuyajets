import { and, asc, desc, eq, isNull, lte, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { BarList, ColumnChart } from "@/components/admin/charts";
import { DoneButton } from "@/components/admin/InquiryForms";
import { MovementTable } from "@/components/admin/MovementTable";
import { InquiryPill, Notice, PageTitle, Panel, Pill, Stat } from "@/components/admin/ui";
import { db, schema } from "@/db";
import { SERIES_1, SERIES_2 } from "@/lib/chart-colors";
import { ago, dateTime, num } from "@/lib/format";
import { inquiryRef, OPEN_STATUSES } from "@/lib/inquiry-status";
import { can } from "@/lib/permissions";
import { inventorySummary } from "@/lib/server/admin-data";
import { categoryDistribution, inquiryTrend, shortDay, stockFlow, topInquired } from "@/lib/server/analytics";
import { requireUser } from "@/lib/server/auth";

export const metadata: Metadata = { title: "Overview" };

export default async function Overview({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const canInq = can(user, "inquiries.view");
  const { inquiries: I, customers: C, followUps: F, stockMovements: M, products: P, users: U } = schema;

  const [inv, [cust], inqCounts, recentInq, due, moves, trend, flow, top, cats] = await Promise.all([
    inventorySummary(),
    db.select({ n: sql<number>`count(*)::int` }).from(C).where(isNull(C.mergedIntoId)),
    db.select({ status: I.status, n: sql<number>`count(*)::int` }).from(I).groupBy(I.status),
    canInq
      ? db.select({ i: I, name: C.name }).from(I).innerJoin(C, eq(C.id, I.customerId)).where(sql`${I.status} in ('new','contacted','waiting')`).orderBy(desc(I.createdAt)).limit(6)
      : Promise.resolve([]),
    canInq
      ? db.select({ f: F, name: C.name, who: U.name }).from(F).innerJoin(C, eq(C.id, F.customerId)).leftJoin(U, eq(U.id, F.assignedTo))
          .where(and(isNull(F.completedAt), lte(F.dueAt, new Date(Date.now() + 86400_000)))).orderBy(asc(F.dueAt)).limit(8)
      : Promise.resolve([]),
    db.select({ m: M, productName: P.name, sku: P.sku, userName: U.name }).from(M).innerJoin(P, eq(P.id, M.productId)).leftJoin(U, eq(U.id, M.userId)).orderBy(desc(M.createdAt), desc(M.id)).limit(8),
    inquiryTrend(30),
    stockFlow(14),
    topInquired(30),
    categoryDistribution(10),
  ]);
  const count = (s: string) => inqCounts.find((c) => c.status === s)?.n ?? 0;
  const pending = OPEN_STATUSES.filter((s) => s !== "new").reduce((a, s) => a + count(s), 0);

  return (
    <>
      <PageTitle title="Overview">Good to see you, {user.name.split(" ")[0]}. Everything below comes straight from the store&rsquo;s database.</PageTitle>
      {sp.denied && <Notice tone="warn">Your account doesn&rsquo;t have access to that page. Ask the owner if you need it.</Notice>}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Products on the website" value={num(inv.products)} href="/admin/products" />
        <Stat label="Units in the store" value={num(inv.units)} href="/admin/inventory" note={inv.reserved ? `${num(inv.reserved)} reserved for customers` : undefined} />
        <Stat label="Low stock" value={num(inv.low)} tone={inv.low ? "warn" : "plain"} href="/admin/inventory?stock=low" />
        <Stat label="Out of stock" value={num(inv.out)} tone={inv.out ? "bad" : "plain"} href="/admin/inventory?stock=out" />
        {canInq && <Stat label="New inquiries" value={num(count("new"))} tone={count("new") ? "warn" : "plain"} href="/admin/inquiries?status=new" />}
        {canInq && <Stat label="Pending inquiries" value={num(pending)} href="/admin/inquiries" note="Contacted, waiting or reserved" />}
        {canInq && <Stat label="Completed inquiries" value={num(count("completed"))} tone="good" href="/admin/inquiries?status=completed" />}
        {can(user, "customers.view") && <Stat label="Customers" value={num(cust?.n ?? 0)} href="/admin/customers" />}
      </div>

      {(due.length > 0 || recentInq.length > 0) && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          {canInq && (
            <Panel title="Follow-ups due" actions={<Pill tone={due.some(({ f }) => f.dueAt < new Date()) ? "bad" : "plain"}>{due.length}</Pill>}>
              {due.length ? (
                <ul className="grid gap-2">
                  {due.map(({ f, name, who }) => (
                    <li key={f.id} className="flex items-start justify-between gap-2 border-b border-rule pb-2 text-sm">
                      <div>
                        <Link href={f.inquiryId ? `/admin/inquiries/${f.inquiryId}` : `/admin/customers/${f.customerId}`} className="font-semibold hover:underline">{name}</Link>
                        <span className="text-muted"> · {f.note || "Follow up"}</span>
                        <p className="text-xs text-muted">{dateTime(f.dueAt)} · {who ?? "Unassigned"} {f.dueAt < new Date() && <Pill tone="bad">Overdue</Pill>}</p>
                      </div>
                      {can(user, "inquiries.manage") && <DoneButton id={f.id} />}
                    </li>
                  ))}
                </ul>
              ) : <p className="text-muted">Nothing due in the next 24 hours.</p>}
            </Panel>
          )}
          {canInq && (
            <Panel title="Inquiries to answer" actions={<Link href="/admin/inquiries" className="text-sm font-semibold text-enamel underline">All inquiries</Link>}>
              {recentInq.length ? (
                <ul className="grid gap-2">
                  {recentInq.map(({ i, name }) => (
                    <li key={i.id} className="flex items-start justify-between gap-2 border-b border-rule pb-2 text-sm">
                      <div className="min-w-0">
                        <Link href={`/admin/inquiries/${i.id}`} className="font-semibold hover:underline">{name}</Link>
                        <span className="text-muted"> · {i.productName ?? "General inquiry"}</span>
                        <p className="text-xs text-muted">{inquiryRef(i.id)} · {ago(i.createdAt)}</p>
                      </div>
                      <InquiryPill status={i.status} />
                    </li>
                  ))}
                </ul>
              ) : <p className="text-muted">No open inquiries. Nice.</p>}
            </Panel>
          )}
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {canInq && (
          <Panel title="Inquiries per day, last 30 days">
            <ColumnChart label="Inquiries per day, last 30 days" labels={trend.days.map(shortDay)} series={[{ name: "Inquiries", color: SERIES_1, values: trend.values }]} />
          </Panel>
        )}
        <Panel title="Stock movement, last 14 days (units)">
          <ColumnChart label="Units into and out of stock per day, last 14 days" labels={flow.days.map(shortDay)} series={[{ name: "Into stock", color: SERIES_1, values: flow.in }, { name: "Out of stock", color: SERIES_2, values: flow.out }]} />
        </Panel>
        {canInq && (
          <Panel title="Most inquired products, last 30 days">
            <BarList label="Most inquired products" rows={top.map((t) => ({ label: t.name, value: t.n, href: t.id ? `/admin/products/${t.id}` : undefined }))} empty="No product inquiries in the last 30 days." />
          </Panel>
        )}
        <Panel title="Products per category">
          <BarList label="Active products per category" rows={cats.map((c) => ({ label: c.name, value: c.n, note: `· ${num(c.units)} units` }))} empty="No products yet." />
        </Panel>
      </div>

      <Panel title="Recent inventory activity" className="mt-6" actions={<Link href="/admin/stock-history" className="text-sm font-semibold text-enamel underline">Stock history</Link>}>
        <MovementTable rows={moves.map((r) => ({ ...r.m, productName: r.productName, sku: r.sku, userName: r.userName }))} />
      </Panel>
    </>
  );
}
