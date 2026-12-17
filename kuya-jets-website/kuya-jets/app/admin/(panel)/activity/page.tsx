import { and, desc, eq, gte, ilike, lt, or, sql, type SQL } from "drizzle-orm";
import type { Metadata } from "next";
import { AdminPagination } from "@/components/admin/AdminPagination";
import { FilterForm } from "@/components/admin/client";
import { Empty, PageTitle, TableWrap } from "@/components/admin/ui";
import { db, schema } from "@/db";
import { dateTime } from "@/lib/format";
import { escapeLike, pageParam, str } from "@/lib/server/admin-data";
import { requireUser } from "@/lib/server/auth";

export const metadata: Metadata = { title: "Activity log" };
type SP = Promise<Record<string, string | string[] | undefined>>;
const { activityLogs: L, users: U } = schema;

const AREAS: Record<string, string> = {
  product: "Products",
  category: "Categories",
  brand: "Brands",
  customer: "Customers",
  inquiry: "Inquiries",
  sale: "Sales",
  user: "Staff & sign-ins",
  settings: "Settings",
  export: "Downloads",
};

export default async function Activity({ searchParams }: { searchParams: SP }) {
  await requireUser("logs.view");
  const sp = await searchParams;
  const where: (SQL | undefined)[] = [];
  const q = str(sp.q).trim();
  if (q) where.push(or(ilike(L.summary, `%${escapeLike(q)}%`), ilike(L.action, `%${escapeLike(q)}%`)));
  const area = str(sp.area);
  if (area in AREAS) where.push(eq(L.entity, area));
  const user = str(sp.user);
  if (/^[0-9a-f-]{36}$/.test(user)) where.push(eq(L.userId, user));
  const from = str(sp.from), to = str(sp.to);
  if (/^\d{4}-\d{2}-\d{2}$/.test(from)) where.push(gte(L.createdAt, new Date(`${from}T00:00:00+08:00`)));
  if (/^\d{4}-\d{2}-\d{2}$/.test(to)) where.push(lt(L.createdAt, new Date(new Date(`${to}T00:00:00+08:00`).getTime() + 86400_000)));
  const page = pageParam(sp.page);
  const per = 50;
  const cond = and(...where);
  const [rows, [{ total }], staff] = await Promise.all([
    db.select({ l: L, userName: U.name }).from(L).leftJoin(U, eq(U.id, L.userId)).where(cond).orderBy(desc(L.createdAt), desc(L.id)).limit(per).offset((page - 1) * per),
    db.select({ total: sql<number>`count(*)::int` }).from(L).where(cond),
    db.select({ id: U.id, name: U.name }).from(U).orderBy(U.name),
  ]);
  const v = (k: string) => str(sp[k]);
  return (
    <>
      <PageTitle title="Activity log">
        Important changes made in the admin: who did what, and when. Stock changes have their own detailed record in Stock history.
      </PageTitle>
      <FilterForm>
        <label className="flex-[2_1_12rem]"><span className="mb-1 block text-sm font-medium text-muted">Search</span><input name="q" type="search" defaultValue={v("q")} placeholder="e.g. price, merged, password" className="admin-field" /></label>
        <label className="flex-[1_1_9rem]"><span className="mb-1 block text-sm font-medium text-muted">Area</span>
          <select name="area" defaultValue={v("area")} className="admin-field"><option value="">All</option>{Object.entries(AREAS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        </label>
        <label className="flex-[1_1_9rem]"><span className="mb-1 block text-sm font-medium text-muted">Person</span>
          <select name="user" defaultValue={v("user")} className="admin-field"><option value="">Everyone</option>{staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
        </label>
        <label className="flex-[1_1_8rem]"><span className="mb-1 block text-sm font-medium text-muted">From</span><input name="from" type="date" defaultValue={v("from")} className="admin-field" /></label>
        <label className="flex-[1_1_8rem]"><span className="mb-1 block text-sm font-medium text-muted">To</span><input name="to" type="date" defaultValue={v("to")} className="admin-field" /></label>
      </FilterForm>
      {rows.length === 0 ? (
        <Empty title="Nothing found">Try a different search or date range.</Empty>
      ) : (
        <TableWrap>
          <table className="tbl">
            <thead><tr><th>When</th><th>Who</th><th>What happened</th><th>Area</th><th>IP address</th></tr></thead>
            <tbody>
              {rows.map(({ l, userName }) => (
                <tr key={l.id}>
                  <td className="whitespace-nowrap text-sm">{dateTime(l.createdAt)}</td>
                  <td className="whitespace-nowrap">{userName ?? <span className="text-muted">System</span>}</td>
                  <td>{l.summary || l.action}</td>
                  <td className="whitespace-nowrap text-sm text-muted">{AREAS[l.entity] ?? l.entity}</td>
                  <td className="whitespace-nowrap font-mono text-xs text-muted">{l.ip ?? ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      )}
      <AdminPagination page={page} pages={Math.max(1, Math.ceil(total / per))} total={total} params={sp} basePath="/admin/activity" noun="entries" />
    </>
  );
}
