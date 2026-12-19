import { and, desc, eq, ilike, isNull, or, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { AdminPagination } from "@/components/admin/AdminPagination";
import { FilterForm } from "@/components/admin/client";
import { Empty, PageTitle, TableWrap } from "@/components/admin/ui";
import { db, schema } from "@/db";
import { ago, peso } from "@/lib/format";
import { can } from "@/lib/permissions";
import { displayPhone, normalizePhone } from "@/lib/phone";
import { escapeLike, pageParam, str } from "@/lib/server/admin-data";
import { requireUser } from "@/lib/server/auth";
import { possibleDuplicates } from "@/lib/server/customers";

export const metadata: Metadata = { title: "Customers" };
type SP = Promise<Record<string, string | string[] | undefined>>;
const { customers: C } = schema;

export default async function CustomersPage({ searchParams }: { searchParams: SP }) {
  const user = await requireUser("customers.view");
  const sp = await searchParams;
  const q = str(sp.q).trim();
  const like = `%${escapeLike(q)}%`;
  const phone = normalizePhone(q);
  const cond = and(isNull(C.mergedIntoId), q ? or(ilike(C.name, like), ilike(C.email, like), ilike(C.mobile, like), phone ? eq(C.mobile, phone) : undefined) : undefined);
  const page = pageParam(sp.page);
  const per = 50;
  const [rows, [{ total }], dupes] = await Promise.all([
    db
      .select({
        id: C.id, name: C.name, mobile: C.mobile, email: C.email, createdAt: C.createdAt,
        inquiries: sql<number>`(select count(*)::int from inquiries i where i.customer_id = ${C.id})`,
        lastInquiry: sql<Date | null>`(select max(created_at) from inquiries i where i.customer_id = ${C.id})`,
        spent: sql<string>`(select coalesce(sum(total), 0) from sales s where s.customer_id = ${C.id} and s.status = 'completed')`,
      })
      .from(C)
      .where(cond)
      .orderBy(desc(sql`coalesce((select max(created_at) from inquiries i where i.customer_id = ${C.id}), ${C.createdAt})`))
      .limit(per)
      .offset((page - 1) * per),
    db.select({ total: sql<number>`count(*)::int` }).from(C).where(cond),
    possibleDuplicates(db),
  ]);
  return (
    <>
      <PageTitle title="Customers" actions={can(user, "customers.edit") && dupes.length > 0 && <Link href="/admin/customers/duplicates" className="abtn-ghost">Review {dupes.length} possible duplicate{dupes.length === 1 ? "" : "s"}</Link>}>
        Customers are added automatically from inquiries and sales. Someone who uses the same mobile number or email again is matched to their existing record.
      </PageTitle>
      <FilterForm>
        <label className="flex-[1_1_20rem]"><span className="mb-1 block text-sm font-medium text-muted">Search</span><input name="q" type="search" defaultValue={q} placeholder="Name, mobile number or email" className="admin-field" /></label>
      </FilterForm>
      {rows.length ? (
        <TableWrap>
          <table className="tbl min-w-[720px]">
            <thead><tr><th>Customer</th><th>Contact</th><th className="num">Inquiries</th><th>Last inquiry</th>{can(user, "sales.view") && <th className="num">Bought</th>}</tr></thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id}>
                  <td><Link href={`/admin/customers/${c.id}`} className="font-semibold hover:text-enamel hover:underline">{c.name}</Link></td>
                  <td className="text-sm">{displayPhone(c.mobile)}<span className="block text-muted">{c.email}</span></td>
                  <td className="num">{c.inquiries}</td>
                  <td className="text-sm text-muted">{c.lastInquiry ? ago(c.lastInquiry) : "—"}</td>
                  {can(user, "sales.view") && <td className="num">{Number(c.spent) ? peso(c.spent) : "—"}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      ) : (
        <Empty title="No customers found">{q ? "Try part of the name or the last digits of the number." : "Customers appear here after their first inquiry or purchase."}</Empty>
      )}
      <AdminPagination page={page} pages={Math.max(1, Math.ceil(total / per))} total={total} params={sp} basePath="/admin/customers" noun="customers" />
    </>
  );
}
