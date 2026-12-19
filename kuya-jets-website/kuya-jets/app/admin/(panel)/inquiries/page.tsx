import { and, desc, eq, ilike, isNull, or, sql, type SQL } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { AdminPagination } from "@/components/admin/AdminPagination";
import { FilterForm } from "@/components/admin/client";
import { Empty, InquiryPill, PageTitle, TableWrap } from "@/components/admin/ui";
import { db, schema } from "@/db";
import { ago, dateTime } from "@/lib/format";
import { INQUIRY_SOURCE_LABEL, INQUIRY_STATUS_LABEL, INQUIRY_STATUSES, inquiryRef, OPEN_STATUSES, type InquiryStatus } from "@/lib/inquiry-status";
import { can } from "@/lib/permissions";
import { displayPhone } from "@/lib/phone";
import { escapeLike, int, pageParam, str } from "@/lib/server/admin-data";
import { requireUser } from "@/lib/server/auth";

export const metadata: Metadata = { title: "Customer inquiries" };
type SP = Promise<Record<string, string | string[] | undefined>>;
const { inquiries: I, customers: C, users: U } = schema;

export default async function InquiriesPage({ searchParams }: { searchParams: SP }) {
  const user = await requireUser("inquiries.view");
  const sp = await searchParams;
  const status = str(sp.status);
  const where: (SQL | undefined)[] = [];
  if (status === "open" || !status) where.push(sql`${I.status} in ('new','contacted','waiting','reserved')`);
  else if ((INQUIRY_STATUSES as readonly string[]).includes(status)) where.push(eq(I.status, status as InquiryStatus));
  const q = str(sp.q).trim();
  if (q) {
    const like = `%${escapeLike(q)}%`;
    const refNum = Number(q.replace(/^INQ-?/i, ""));
    where.push(or(ilike(I.contactName, like), ilike(C.name, like), ilike(I.contactMobile, like), ilike(I.contactEmail, like), ilike(I.productName, like), ilike(I.productSku, like), ilike(I.vehicle, like), ilike(I.message, like), Number.isInteger(refNum) && refNum > 0 ? eq(I.id, refNum) : undefined));
  }
  const assigned = str(sp.assigned);
  if (assigned === "me") where.push(eq(I.assignedTo, user.id));
  if (assigned === "none") where.push(isNull(I.assignedTo));
  const source = str(sp.source);
  if (source in INQUIRY_SOURCE_LABEL) where.push(eq(I.source, source as keyof typeof INQUIRY_SOURCE_LABEL));
  const product = int(sp.product);
  if (product) where.push(eq(I.productId, product));

  const page = pageParam(sp.page);
  const per = 40;
  const cond = and(...where);
  const [rows, [{ total }], counts] = await Promise.all([
    db
      .select({ i: I, customerName: C.name, assignee: U.name })
      .from(I)
      .innerJoin(C, eq(C.id, I.customerId))
      .leftJoin(U, eq(U.id, I.assignedTo))
      .where(cond)
      .orderBy(sql`case when ${I.status} = 'new' then 0 else 1 end`, desc(I.createdAt))
      .limit(per)
      .offset((page - 1) * per),
    db.select({ total: sql<number>`count(*)::int` }).from(I).innerJoin(C, eq(C.id, I.customerId)).where(cond),
    db.select({ status: I.status, n: sql<number>`count(*)::int` }).from(I).groupBy(I.status),
  ]);
  const count = (s: InquiryStatus) => counts.find((c) => c.status === s)?.n ?? 0;
  const openCount = OPEN_STATUSES.reduce((a, s) => a + count(s), 0);
  const tabs: [string, string, number][] = [["", "Open", openCount], ...INQUIRY_STATUSES.map((s) => [s, INQUIRY_STATUS_LABEL[s], count(s)] as [string, string, number]), ["all", "All", counts.reduce((a, c) => a + c.n, 0)]];
  const tabHref = (s: string) => {
    const p = new URLSearchParams();
    if (s) p.set("status", s);
    for (const k of ["q", "assigned", "source", "product"]) if (str(sp[k])) p.set(k, str(sp[k]));
    return `/admin/inquiries${p.size ? `?${p}` : ""}`;
  };

  return (
    <>
      <PageTitle title="Customer inquiries" actions={can(user, "inquiries.manage") && <Link href="/admin/inquiries/new" className="abtn-primary">Record phone or walk-in inquiry</Link>}>
        Inquiries from the website arrive here automatically. Open one to contact the customer, update its status and add notes. Inquiries never change stock unless you hold units for the customer.
      </PageTitle>

      <nav aria-label="Inquiry status" className="-mx-3 mb-4 overflow-x-auto px-3">
        <ul className="flex w-max gap-1 border-b-2 border-ink/10">
          {tabs.map(([s, label, n]) => (
            <li key={s || "open"}>
              <Link href={tabHref(s)} aria-current={(status || "") === s ? "page" : undefined} className="-mb-0.5 flex min-h-11 items-center gap-2 border-b-[3px] border-transparent px-3 text-sm font-semibold text-muted hover:text-ink aria-[current=page]:border-enamel aria-[current=page]:text-ink">
                {label} <span className="rounded-full bg-whitewash px-2 text-xs">{n}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <FilterForm>
        {status && <input type="hidden" name="status" value={status} />}
        {product && <input type="hidden" name="product" value={product} />}
        <label className="flex-[2_1_14rem]"><span className="mb-1 block text-sm font-medium text-muted">Search</span><input name="q" type="search" defaultValue={str(sp.q)} placeholder="Name, number, product, vehicle or INQ number" className="admin-field" /></label>
        <label className="flex-[1_1_9rem]"><span className="mb-1 block text-sm font-medium text-muted">Assigned</span>
          <select name="assigned" defaultValue={assigned} className="admin-field"><option value="">Anyone</option><option value="me">Me</option><option value="none">Nobody</option></select>
        </label>
        <label className="flex-[1_1_9rem]"><span className="mb-1 block text-sm font-medium text-muted">Came from</span>
          <select name="source" defaultValue={source} className="admin-field"><option value="">Anywhere</option>{Object.entries(INQUIRY_SOURCE_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        </label>
      </FilterForm>

      {rows.length ? (
        <TableWrap>
          <table className="tbl min-w-[880px]">
            <thead><tr><th>Inquiry</th><th>Customer</th><th>Asking about</th><th>Status</th><th>Assigned</th></tr></thead>
            <tbody>
              {rows.map(({ i, customerName, assignee }) => (
                <tr key={i.id} className={i.status === "new" ? "bg-enamel/[0.04]" : ""}>
                  <td className="whitespace-nowrap">
                    <Link href={`/admin/inquiries/${i.id}`} className="font-semibold text-enamel hover:underline">{inquiryRef(i.id)}</Link>
                    <span className="block text-xs text-muted" title={dateTime(i.createdAt)}>{ago(i.createdAt)} · {INQUIRY_SOURCE_LABEL[i.source]}</span>
                  </td>
                  <td>
                    <span className="font-semibold">{customerName}</span>
                    <span className="block text-sm text-muted">{displayPhone(i.contactMobile) || i.contactEmail}</span>
                  </td>
                  <td className="max-w-[22rem]">
                    {i.productName ? <>{i.productName} <span className="text-muted">× {i.quantity}</span></> : <span className="text-muted">General inquiry</span>}
                    {(i.vehicle || i.message) && <span className="block truncate text-sm text-muted">{[i.vehicle, i.message].filter(Boolean).join(" · ")}</span>}
                  </td>
                  <td><InquiryPill status={i.status} />{i.reservedQty > 0 && <span className="block text-xs text-muted">{i.reservedQty} held</span>}</td>
                  <td>{assignee ?? <span className="text-muted">—</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      ) : (
        <Empty title={status === "new" || !status ? "No open inquiries" : "No inquiries match"}>New inquiries from the website will show up here.</Empty>
      )}
      <AdminPagination page={page} pages={Math.max(1, Math.ceil(total / per))} total={total} params={sp} basePath="/admin/inquiries" noun="inquiries" />
    </>
  );
}
