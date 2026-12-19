"use client";

import { ActionButton, ActionForm } from "@/components/admin/client";
import { Field } from "@/components/ui/form";
import { deleteTaxon, saveTaxon } from "@/app/admin/(panel)/categories/actions";

type Row = { id: number; name: string; description?: string; sortOrder?: number; active: boolean; count: number };

/** Inline-editable list for categories and brands. */
export function TaxonManager({ kind, rows }: { kind: "category" | "brand"; rows: Row[] }) {
  const isCat = kind === "category";
  return (
    <div className="grid gap-6">
      <ActionForm action={saveTaxon} submitLabel={`Add ${kind}`} reset className="panel grid gap-3 p-4 sm:grid-cols-[1fr_1.5fr_auto] sm:items-end">
        {(fe) => (
          <>
            <input type="hidden" name="kind" value={kind} />
            <input type="hidden" name="active" value="on" />
            <Field label={`New ${kind} name`} error={fe.name}>{(a) => <input {...a} name="name" maxLength={80} required className="admin-field" />}</Field>
            {isCat ? (
              <Field label="Short description" optional error={fe.description}>{(a) => <input {...a} name="description" maxLength={300} className="admin-field" />}</Field>
            ) : <span />}
          </>
        )}
      </ActionForm>

      <ul className="grid gap-2">
        {rows.map((r) => (
          <li key={r.id} className="panel p-3">
            <ActionForm action={saveTaxon} submitLabel="Save" submitClass="abtn-ghost" className={`grid items-end gap-3 ${isCat ? "md:grid-cols-[1.2fr_2fr_5rem_auto_auto]" : "md:grid-cols-[2fr_auto_auto]"}`}
              footer={<ActionButton action={deleteTaxon} fields={{ id: r.id, kind }} label="Delete" confirm="Delete?" className="abtn-danger" />}>
              {(fe) => (
                <>
                  <input type="hidden" name="kind" value={kind} />
                  <input type="hidden" name="id" value={r.id} />
                  <Field label={<>Name <span className="font-normal text-muted">· {r.count} product{r.count === 1 ? "" : "s"}</span></>} error={fe.name}>{(a) => <input {...a} name="name" defaultValue={r.name} maxLength={80} className="admin-field" />}</Field>
                  {isCat && <Field label="Description" optional>{(a) => <input {...a} name="description" defaultValue={r.description} maxLength={300} className="admin-field" />}</Field>}
                  {isCat && <Field label="Order">{(a) => <input {...a} name="sortOrder" type="number" min={0} defaultValue={r.sortOrder} className="admin-field" />}</Field>}
                  <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="active" defaultChecked={r.active} className="size-5 accent-enamel" /> Show</label>
                </>
              )}
            </ActionForm>
          </li>
        ))}
      </ul>
    </div>
  );
}
