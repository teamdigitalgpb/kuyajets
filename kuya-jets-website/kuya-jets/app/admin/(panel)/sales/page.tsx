import { and, desc, eq, gte, ilike, lt, or, sql, type SQL } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { AdminPagination } from "@/components/admin/AdminPagination";
import { FilterForm } from "@/components/admin/client";
import { paymentLabel } from "@/lib/payment";
import { Empty, PageTitle, Pill, Stat, TableWrap } from "@/components/admin/ui";
import { db, schema } from "@/db";
import { dateTime, isoDay, num, peso } from "@/lib/format";
import { can } from "@/lib/permissions";
import { escapeLike, pageParam, str } from "@/lib/server/admin-data";
import { requireUser } from "@/lib/server/auth";

export const metadata: Metadata = { title: "Sales records" };
type SP = Promise<Record<string, string | string[] | undefined>>;
const { sales: S, users: U } = schema;
const day = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "");

export default async function SalesPage({ searchParams }: { searchParams: SP }) {
  const user = await requireUser("sales.view");
  const sp = await searchParams;
  const today = isoDay();
  const from = day(str(sp.from)), to = day(str(sp.to));
  const where: (SQL | undefined)[] = [];
  if (from) where.push(gte(S.soldAt, new Date(`${from}T00:00:00+08:00`)));
  if (to) where.push(lt(S.soldAt, new Date(new Date(`${to}T00:00:00+08:00`).getTime() + 86400_000)));
  const q = str(sp.q).trim();
  if (q) where.push(or(ilike(S.refNo, `%${escapeLike(q)}%`), ilike(S.customerName, `%${escapeLike(q)}%`), sql`exists (select 1 from sale_items si where si.sale_id = ${S.id} and (si.name ilike ${`%${escapeLike(q)}%`} or si.sku ilike ${`%${escapeLike(q)}%`}))`));
  const status = str(sp.status);
  if (status === "void") where.push(eq(S.status, "void"));
  else if (status !== "all") where.push(eq(S.status, "completed"));
  const page = pageParam(sp.page);
  const per = 50;
  const cond = and(...where);
  const todayStart = new Date(`${today}T00:00:00+08:00`);
  const [rows, [agg], [t]] = await Promise.all([
    db
      .select({ s: S, by: U.name, items: sql<number>`(select coalesce(sum(qty),0)::int from sale_items si where si.sale_id = ${S.id})` })
      .from(S)
      .leftJoin(U, eq(U.id, S.userId))
      .where(cond)
      .orderBy(desc(S.soldAt), desc(S.id))
      .limit(per)
      .offset((page - 1) * per),
    db.select({ n: sql<number>`count(*)::int`, total: sql<string>`coalesce(sum(${S.total}) filter (where ${S.status} = 'completed'), 0)` }).from(S).where(cond),
    db.select({ n: sql<number>`count(*)::int`, total: sql<string>`coalesce(sum(${S.total}), 0)` }).from(S).where(and(eq(S.status, "completed"), gte(S.soldAt, todayStart))),
  ]);
  return (
    <>
      <PageTitle title="Sales records" actions={can(user, "sales.record") && <Link href="/admin/sales/new" className="abtn-primary">Record sale</Link>}>
        Sales made in the store. Recording a sale deducts the items from stock. To undo one, open it and void it.
      </PageTitle>
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Sales today" value={num(t?.n ?? 0)} />
        <Stat label="Sold today" value={peso(t?.total ?? 0)} />
        <Stat label="Sales in this list" value={num(agg?.n ?? 0)} />
        <Stat label="Total in this list" value={peso(agg?.total ?? 0)} note="Excludes voided sales" />
      </div>
      <FilterForm>
        <label className="flex-[2_1_12rem]"><span className="mb-1 block text-sm font-medium text-muted">Search</span><input name="q" type="search" defaultValue={q} placeholder="Reference, customer or item" className="admin-field" /></label>
        <label className="flex-[1_1_9rem]"><span className="mb-1 block text-sm font-medium text-muted">From</span><input name="from" type="date" defaultValue={from} className="admin-field" /></label>
        <label className="flex-[1_1_9rem]"><span className="mb-1 block text-sm font-medium text-muted">To</span><input name="to" type="date" defaultValue={to} className="admin-field" /></label>
        <label className="flex-[1_1_9rem]"><span className="mb-1 block text-sm font-medium text-muted">Show</span>
          <select name="status" defaultValue={status} className="admin-field"><option value="">Completed</option><option value="void">Voided</option><option value="all">All</option></select>
        </label>
      </FilterForm>
      {rows.length ? (
        <TableWrap>
          <table className="tbl min-w-[760px]">
            <thead><tr><th>Reference</th><th>Date</th><th>Customer</th><th className="num">Items</th><th>Payment</th><th>Recorded by</th><th className="num">Total</th></tr></thead>
            <tbody>
              {rows.map(({ s, by, items }) => (
                <tr key={s.id} className={s.status === "void" ? "text-muted line-through" : ""}>
                  <td><Link href={`/admin/sales/${s.id}`} className="font-semibold text-enamel hover:underline">{s.refNo}</Link>{s.status === "void" && <> <Pill tone="bad">Voided</Pill></>}</td>
                  <td className="whitespace-nowrap">{dateTime(s.soldAt)}</td>
                  <td>{s.customerName || "—"}</td>
                  <td className="num">{items}</td>
                  <td>{paymentLabel(s.paymentMethod)}</td>
                  <td>{by ?? "—"}</td>
                  <td className="num font-semibold">{peso(s.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      ) : (
        <Empty title="No sales found" action={can(user, "sales.record") && <Link href="/admin/sales/new" className="abtn-primary">Record a sale</Link>}>Change the dates or record the first sale.</Empty>
      )}
      <AdminPagination page={page} pages={Math.max(1, Math.ceil((agg?.n ?? 0) / per))} total={agg?.n ?? 0} params={sp} basePath="/admin/sales" noun="sales" />
    </>
  );
}
