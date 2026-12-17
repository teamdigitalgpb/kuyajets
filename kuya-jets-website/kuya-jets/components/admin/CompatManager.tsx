"use client";

import { ActionButton, ActionForm } from "@/components/admin/client";
import { Field } from "@/components/ui/form";
import { addCompat, removeCompat } from "@/app/admin/(panel)/products/actions";

type Row = { id: number; vehicleType: "motorcycle" | "car" | "universal"; make: string; model: string; yearFrom: number | null; yearTo: number | null; notes: string };
const TYPE = { motorcycle: "Motorcycle", car: "Car", universal: "Universal" };

export function CompatManager({ productId, rows, canEdit }: { productId: number; rows: Row[]; canEdit: boolean }) {
  return (
    <div className="grid gap-4">
      {rows.length ? (
        <table className="tbl">
          <thead><tr><th>Vehicle</th><th>Years</th><th>Notes</th>{canEdit && <th><span className="sr-only">Remove</span></th>}</tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td><span className="font-semibold">{[r.make, r.model].filter(Boolean).join(" ")}</span><span className="block text-xs text-muted">{TYPE[r.vehicleType]}</span></td>
                <td>{r.yearFrom || r.yearTo ? `${r.yearFrom ?? "…"}–${r.yearTo ?? "…"}` : "All"}</td>
                <td className="text-muted">{r.notes}</td>
                {canEdit && <td className="text-right"><ActionButton action={removeCompat} fields={{ id: r.id }} label="Remove" className="abtn-ghost min-h-8 px-2 text-xs" /></td>}
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="text-muted">No vehicles listed. Customers can still search by product name and SKU.</p>
      )}
      {canEdit && (
        <ActionForm action={addCompat} submitLabel="Add vehicle" reset className="grid gap-3 rounded-[3px] border-2 border-dashed border-ink/25 p-4 sm:grid-cols-6">
          {(fe) => (
            <>
              <input type="hidden" name="productId" value={productId} />
              <Field label="Type" className="sm:col-span-2">{(a) => <select {...a} name="vehicleType" className="admin-field"><option value="motorcycle">Motorcycle</option><option value="car">Car</option><option value="universal">Universal</option></select>}</Field>
              <Field label="Make" optional className="sm:col-span-2" error={fe.make}>{(a) => <input {...a} name="make" placeholder="Honda" maxLength={60} className="admin-field" />}</Field>
              <Field label="Model" className="sm:col-span-2" error={fe.model}>{(a) => <input {...a} name="model" placeholder="Click 125i" maxLength={80} className="admin-field" />}</Field>
              <Field label="From year" optional className="sm:col-span-2" error={fe.yearFrom}>{(a) => <input {...a} name="yearFrom" type="number" min={1950} max={2100} className="admin-field" />}</Field>
              <Field label="To year" optional className="sm:col-span-2" error={fe.yearTo}>{(a) => <input {...a} name="yearTo" type="number" min={1950} max={2100} className="admin-field" />}</Field>
              <Field label="Notes" optional className="sm:col-span-2" error={fe.notes}>{(a) => <input {...a} name="notes" maxLength={200} className="admin-field" />}</Field>
            </>
          )}
        </ActionForm>
      )}
    </div>
  );
}
