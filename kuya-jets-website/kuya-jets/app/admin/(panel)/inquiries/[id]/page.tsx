import { and, asc, desc, eq, ne } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AssignForm, DoneButton, FollowUpForm, NoteForm, StatusForm } from "@/components/admin/InquiryForms";
import { InquiryPill, PageTitle, Panel, Pill } from "@/components/admin/ui";
import { db, schema } from "@/db";
import { dateTime, localDateTimeValue, peso } from "@/lib/format";
import { INQUIRY_SOURCE_LABEL, inquiryRef } from "@/lib/inquiry-status";
import { can } from "@/lib/permissions";
import { displayPhone, waNumber } from "@/lib/phone";
import { requireUser } from "@/lib/server/auth";
import { getStore } from "@/lib/server/settings";

export const metadata: Metadata = { title: "Inquiry" };
const { inquiries: I, inquiryNotes: N, users: U, customers: C, followUps: F, products: P } = schema;

export default async function InquiryPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser("inquiries.view");
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [row] = await db.select({ i: I, c: C }).from(I).innerJoin(C, eq(C.id, I.customerId)).where(eq(I.id, id));
  if (!row) notFound();
  const { i, c } = row;

  const [notes, staff, followUps, product, others, store] = await Promise.all([
    db.select({ n: N, by: U.name }).from(N).leftJoin(U, eq(U.id, N.userId)).where(eq(N.inquiryId, id)).orderBy(desc(N.createdAt), desc(N.id)),
    db.select({ id: U.id, name: U.name }).from(U).where(eq(U.active, true)).orderBy(U.name),
    db.select({ f: F, who: U.name }).from(F).leftJoin(U, eq(U.id, F.assignedTo)).where(eq(F.inquiryId, id)).orderBy(asc(F.completedAt), asc(F.dueAt)),
    i.productId ? db.select({ id: P.id, slug: P.slug, stockQty: P.stockQty, reservedQty: P.reservedQty, price: P.price, status: P.status }).from(P).where(eq(P.id, i.productId)).then((r) => r[0]) : undefined,
    db.select({ id: I.id, status: I.status, productName: I.productName, createdAt: I.createdAt }).from(I).where(and(eq(I.customerId, c.id), ne(I.id, id))).orderBy(desc(I.createdAt)).limit(5),
    getStore(),
  ]);
  const manage = can(user, "inquiries.manage");
  const mobile = i.contactMobile ?? c.mobile;
  const email = i.contactEmail ?? c.email;
  const ref = inquiryRef(i.id);
  const greeting = `Hi ${i.contactName.split(" ")[0]}, this is ${store.name} about your inquiry ${ref}${i.productName ? ` (${i.productName})` : ""}.`;
  const due = new Date(Date.now() + 86400_000);
  due.setMinutes(0);

  return (
    <>
      <PageTitle title={ref} back={{ href: "/admin/inquiries", label: "Inquiries" }} actions={<InquiryPill status={i.status} />}>
        Received {dateTime(i.createdAt)} via {INQUIRY_SOURCE_LABEL[i.source]}
        {i.consentAt && " · customer agreed to the privacy notice"}
      </PageTitle>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="grid content-start gap-6">
          <Panel title="Request">
            <dl className="grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-sm text-muted">Product</dt>
                <dd className="font-semibold">
                  {i.productName ? (
                    <>
                      {i.productId ? <Link href={`/admin/products/${i.productId}`} className="hover:underline">{i.productName}</Link> : i.productName}
                      <span className="block text-sm font-normal text-muted">SKU {i.productSku} · {peso(i.productPrice)} when asked{product && Number(product.price) !== Number(i.productPrice) && `, ${peso(product.price)} now`}</span>
                    </>
                  ) : "General inquiry"}
                </dd>
              </div>
              <div><dt className="text-sm text-muted">Quantity</dt><dd className="font-semibold">{i.quantity}</dd></div>
              <div><dt className="text-sm text-muted">Vehicle</dt><dd>{i.vehicle || "—"}</dd></div>
              {product && (
                <div>
                  <dt className="text-sm text-muted">Stock now</dt>
                  <dd>{product.stockQty} in store · {product.stockQty - product.reservedQty} available{i.reservedQty > 0 && <> · <Pill tone="info">{i.reservedQty} held for this customer</Pill></>}</dd>
                </div>
              )}
              <div className="sm:col-span-2"><dt className="text-sm text-muted">Message</dt><dd className="whitespace-pre-line">{i.message || "—"}</dd></div>
              {i.outcome && <div className="sm:col-span-2"><dt className="text-sm text-muted">Outcome</dt><dd>{i.outcome}</dd></div>}
            </dl>
          </Panel>

          <Panel title="Timeline">
            {manage && <div className="mb-5"><NoteForm id={i.id} /></div>}
            <ol className="grid gap-3">
              {notes.map(({ n, by }) => (
                <li key={n.id} className={`rounded-[3px] border-l-4 px-3 py-2 ${n.kind === "note" ? "border-enamel bg-enamel/5" : n.kind === "contact" ? "border-go bg-go/5" : "border-rule bg-whitewash"}`}>
                  <p className="whitespace-pre-line">{n.body}</p>
                  <p className="mt-1 text-xs text-muted">
                    {n.kind === "contact" ? "Contacted customer" : n.kind === "note" ? "Note" : "Update"} · {by ?? "System"} · {dateTime(n.createdAt)}
                  </p>
                </li>
              ))}
            </ol>
          </Panel>
        </div>

        <aside className="grid content-start gap-4">
          <Panel title="Customer">
            <p className="text-lg font-semibold"><Link href={`/admin/customers/${c.id}`} className="hover:underline">{c.name}</Link></p>
            <p className="text-sm text-muted">{displayPhone(mobile)}{mobile && email && " · "}{email}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {mobile && <a href={`tel:${mobile}`} className="abtn-primary">Call</a>}
              {mobile && <a href={`sms:${mobile}?body=${encodeURIComponent(greeting)}`} className="abtn-ghost">Text</a>}
              {mobile && <a href={`https://wa.me/${waNumber(mobile)}?text=${encodeURIComponent(greeting)}`} target="_blank" rel="noopener noreferrer" className="abtn-ghost">WhatsApp</a>}
              {email && <a href={`mailto:${email}?subject=${encodeURIComponent(`${store.name}: your inquiry ${ref}`)}&body=${encodeURIComponent(greeting)}`} className="abtn-ghost">Email</a>}
            </div>
            <p className="mt-2 text-xs text-muted">These open your phone or apps. After talking to the customer, log it in the timeline.</p>
            {others.length > 0 && (
              <div className="mt-4 border-t border-rule pt-3">
                <p className="text-sm font-semibold">Other inquiries from this customer</p>
                <ul className="mt-1 grid gap-1 text-sm">
                  {others.map((o) => (
                    <li key={o.id}><Link href={`/admin/inquiries/${o.id}`} className="text-enamel underline">{inquiryRef(o.id)}</Link> · {o.productName ?? "General"} · <InquiryPill status={o.status} /></li>
                  ))}
                </ul>
              </div>
            )}
          </Panel>

          {manage && (
            <Panel title="Status">
              <StatusForm id={i.id} status={i.status} outcome={i.outcome} reservedQty={i.reservedQty} hasProduct={!!i.productId} maxReserve={product ? product.stockQty - product.reservedQty : 0} />
              {can(user, "sales.record") && i.status !== "completed" && i.status !== "cancelled" && (
                <Link href={`/admin/sales/new?inquiry=${i.id}`} className="abtn-ghost mt-3 w-full">Customer bought it: record sale</Link>
              )}
            </Panel>
          )}

          {manage && (
            <Panel title="Assignment">
              <AssignForm id={i.id} assignedTo={i.assignedTo} staff={staff} />
            </Panel>
          )}

          <Panel title="Follow-ups">
            {followUps.length > 0 ? (
              <ul className="mb-4 grid gap-2">
                {followUps.map(({ f, who }) => {
                  const overdue = !f.completedAt && f.dueAt < new Date();
                  return (
                    <li key={f.id} className="flex items-start justify-between gap-2 rounded-[3px] border border-rule p-2 text-sm">
                      <div>
                        <p className={f.completedAt ? "text-muted line-through" : "font-semibold"}>{f.note || "Follow up"}</p>
                        <p className="text-xs text-muted">{dateTime(f.dueAt)} · {who ?? "Unassigned"} {overdue && <Pill tone="bad">Overdue</Pill>}{f.completedAt && " · done"}</p>
                      </div>
                      {manage && !f.completedAt && <DoneButton id={f.id} />}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mb-4 text-sm text-muted">No follow-ups scheduled.</p>
            )}
            {manage && <FollowUpForm inquiryId={i.id} customerId={c.id} staff={staff} me={user.id} defaultDue={localDateTimeValue(due)} />}
          </Panel>
        </aside>
      </div>
    </>
  );
}

