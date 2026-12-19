import { and, desc, eq, isNull } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CustomerEditForm, EraseButton } from "@/components/admin/CustomerForms";
import { DoneButton, FollowUpForm } from "@/components/admin/InquiryForms";
import { InquiryPill, Notice, PageTitle, Panel, Pill, TableWrap } from "@/components/admin/ui";
import { db, schema } from "@/db";
import { dateOnly, dateTime, localDateTimeValue, peso } from "@/lib/format";
import { inquiryRef } from "@/lib/inquiry-status";
import { can } from "@/lib/permissions";
import { displayPhone, waNumber } from "@/lib/phone";
import { requireUser } from "@/lib/server/auth";

export const metadata: Metadata = { title: "Customer" };
const { customers: C, inquiries: I, sales: S, followUps: F, users: U } = schema;

export default async function CustomerPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireUser("customers.view");
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const sp = await searchParams;
  const [c] = await db.select().from(C).where(eq(C.id, id));
  if (!c) notFound();
  if (c.mergedIntoId) redirect(`/admin/customers/${c.mergedIntoId}`);

  const [inquiries, sales, followUps, staff] = await Promise.all([
    db.select().from(I).where(eq(I.customerId, id)).orderBy(desc(I.createdAt)),
    can(user, "sales.view") ? db.select().from(S).where(eq(S.customerId, id)).orderBy(desc(S.soldAt)) : Promise.resolve([]),
    db.select({ f: F, who: U.name }).from(F).leftJoin(U, eq(U.id, F.assignedTo)).where(and(eq(F.customerId, id), isNull(F.completedAt))).orderBy(F.dueAt),
    db.select({ id: U.id, name: U.name }).from(U).where(eq(U.active, true)).orderBy(U.name),
  ]);
  const interested = [...new Map(inquiries.filter((i) => i.productName).map((i) => [i.productSku, i])).values()];
  const due = new Date(Date.now() + 86400_000);
  due.setMinutes(0);

  return (
    <>
      <PageTitle title={c.name} back={{ href: "/admin/customers", label: "Customers" }}>
        Customer since {dateOnly(c.createdAt)} · {inquiries.length} inquir{inquiries.length === 1 ? "y" : "ies"}
        {sales.length > 0 && ` · ${sales.filter((s) => s.status === "completed").length} purchase(s)`}
      </PageTitle>
      {sp.merged && <Notice tone="good">Records merged. All inquiries and sales are now under this customer.</Notice>}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="grid content-start gap-6">
          <Panel title="Inquiry history">
            {inquiries.length ? (
              <TableWrap>
                <table className="tbl min-w-[560px]">
                  <thead><tr><th>Inquiry</th><th>Product</th><th>Status</th><th>Outcome</th></tr></thead>
                  <tbody>
                    {inquiries.map((i) => (
                      <tr key={i.id}>
                        <td className="whitespace-nowrap"><Link href={`/admin/inquiries/${i.id}`} className="font-semibold text-enamel hover:underline">{inquiryRef(i.id)}</Link><span className="block text-xs text-muted">{dateTime(i.createdAt)}</span></td>
                        <td>{i.productName ?? <span className="text-muted">General</span>}{i.vehicle && <span className="block text-xs text-muted">{i.vehicle}</span>}</td>
                        <td><InquiryPill status={i.status} /></td>
                        <td className="text-sm text-muted">{i.outcome}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableWrap>
            ) : <p className="text-muted">No inquiries.</p>}
          </Panel>

          {can(user, "sales.view") && (
            <Panel title="Purchases">
              {sales.length ? (
                <ul className="grid gap-2">
                  {sales.map((s) => (
                    <li key={s.id} className="flex justify-between gap-3 border-b border-rule pb-2">
                      <span><Link href={`/admin/sales/${s.id}`} className="font-semibold text-enamel hover:underline">{s.refNo}</Link> <span className="text-sm text-muted">{dateOnly(s.soldAt)}</span> {s.status === "void" && <Pill tone="bad">Voided</Pill>}</span>
                      <span className="font-semibold">{peso(s.total)}</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-muted">No recorded purchases.</p>}
            </Panel>
          )}

          {can(user, "customers.edit") ? (
            <Panel title="Details and notes"><CustomerEditForm c={c} /></Panel>
          ) : (
            c.notes && <Panel title="Staff notes"><p className="whitespace-pre-line">{c.notes}</p></Panel>
          )}
        </div>

        <aside className="grid content-start gap-4">
          <Panel title="Contact">
            <p>{displayPhone(c.mobile) || <span className="text-muted">No mobile</span>}</p>
            <p className="text-sm text-muted">{c.email}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {c.mobile && <a href={`tel:${c.mobile}`} className="abtn-primary">Call</a>}
              {c.mobile && <a href={`sms:${c.mobile}`} className="abtn-ghost">Text</a>}
              {c.mobile && <a href={`https://wa.me/${waNumber(c.mobile)}`} target="_blank" rel="noopener noreferrer" className="abtn-ghost">WhatsApp</a>}
              {c.email && <a href={`mailto:${c.email}`} className="abtn-ghost">Email</a>}
            </div>
          </Panel>
          {interested.length > 0 && (
            <Panel title="Interested in">
              <ul className="grid gap-1 text-sm">{interested.map((i) => <li key={i.id}>{i.productId ? <Link href={`/admin/products/${i.productId}`} className="underline">{i.productName}</Link> : i.productName}</li>)}</ul>
            </Panel>
          )}
          <Panel title="Follow-ups">
            {followUps.map(({ f, who }) => (
              <div key={f.id} className="mb-2 flex justify-between gap-2 rounded-[3px] border border-rule p-2 text-sm">
                <div><p className="font-semibold">{f.note || "Follow up"}</p><p className="text-xs text-muted">{dateTime(f.dueAt)} · {who}</p></div>
                {can(user, "inquiries.manage") && <DoneButton id={f.id} />}
              </div>
            ))}
            {can(user, "inquiries.manage") && <FollowUpForm customerId={c.id} staff={staff} me={user.id} defaultDue={localDateTimeValue(due)} />}
          </Panel>
          {can(user, "customers.edit") && (
            <Panel title="Privacy request">
              <p className="mb-3 text-sm text-muted">If the customer asks you to delete their data (Data Privacy Act), erase their name, number, email and messages. Sales totals stay for your records.</p>
              <EraseButton id={c.id} />
            </Panel>
          )}
        </aside>
      </div>
    </>
  );
}
