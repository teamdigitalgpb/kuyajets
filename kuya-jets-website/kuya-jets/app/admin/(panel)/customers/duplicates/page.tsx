import type { Metadata } from "next";
import { MergeButton } from "@/components/admin/CustomerForms";
import { Empty, PageTitle } from "@/components/admin/ui";
import { db } from "@/db";
import { displayPhone } from "@/lib/phone";
import { requireUser } from "@/lib/server/auth";
import { possibleDuplicates } from "@/lib/server/customers";

export const metadata: Metadata = { title: "Possible duplicates" };

export default async function Duplicates() {
  await requireUser("customers.edit");
  const pairs = await possibleDuplicates(db);
  return (
    <>
      <PageTitle title="Possible duplicates" back={{ href: "/admin/customers", label: "Customers" }}>
        These customers have the same name but different contact details. They may be the same person who used another number, or two different people. Merge only if you&rsquo;re sure.
      </PageTitle>
      {pairs.length ? (
        <ul className="grid gap-3">
          {pairs.map((p) => (
            <li key={`${p.a_id}-${p.b_id}`} className="panel grid gap-3 p-4 md:grid-cols-[1fr_1fr_auto] md:items-center">
              <div><a href={`/admin/customers/${p.a_id}`} className="font-semibold underline">{p.a_name}</a><p className="text-sm text-muted">#{p.a_id} · {displayPhone(p.a_mobile) || "no mobile"} · {p.a_email || "no email"}</p></div>
              <div><a href={`/admin/customers/${p.b_id}`} className="font-semibold underline">{p.b_name}</a><p className="text-sm text-muted">#{p.b_id} · {displayPhone(p.b_mobile) || "no mobile"} · {p.b_email || "no email"}</p></div>
              <div className="flex flex-wrap gap-2">
                <MergeButton fromId={p.b_id} intoId={p.a_id} label={`Keep #${p.a_id}`} />
                <MergeButton fromId={p.a_id} intoId={p.b_id} label={`Keep #${p.b_id}`} />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <Empty title="No possible duplicates">Customers with the same name will be listed here for review.</Empty>
      )}
    </>
  );
}
