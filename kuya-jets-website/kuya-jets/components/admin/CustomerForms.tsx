"use client";

import { ActionButton, ActionForm } from "@/components/admin/client";
import { Field } from "@/components/ui/form";
import { eraseCustomer, mergeCustomer, updateCustomer } from "@/app/admin/(panel)/customers/actions";
import { displayPhone } from "@/lib/phone";

export function CustomerEditForm({ c }: { c: { id: number; name: string; mobile: string | null; email: string | null; notes: string } }) {
  return (
    <ActionForm action={updateCustomer} submitLabel="Save customer" className="grid gap-4 sm:grid-cols-2">
      {(fe) => (
        <>
          <input type="hidden" name="id" value={c.id} />
          <Field label="Name" error={fe.name}>{(a) => <input {...a} name="name" defaultValue={c.name} maxLength={80} className="admin-field" />}</Field>
          <Field label="Mobile" optional error={fe.mobile}>{(a) => <input {...a} name="mobile" type="tel" defaultValue={displayPhone(c.mobile)} maxLength={30} className="admin-field" />}</Field>
          <Field label="Email" optional error={fe.email}>{(a) => <input {...a} name="email" type="email" defaultValue={c.email ?? ""} maxLength={120} className="admin-field" />}</Field>
          <Field label="Staff notes" optional error={fe.notes} className="sm:col-span-2" hint="Internal only: preferences, vehicles they own, how they like to be contacted.">
            {(a) => <textarea {...a} name="notes" rows={4} defaultValue={c.notes} maxLength={4000} className="admin-field py-2" />}
          </Field>
        </>
      )}
    </ActionForm>
  );
}

export function MergeButton({ fromId, intoId, label }: { fromId: number; intoId: number; label: string }) {
  return <ActionButton action={mergeCustomer} fields={{ fromId, intoId }} label={label} confirm="Merge these records?" className="abtn-ghost" />;
}

export function EraseButton({ id }: { id: number }) {
  return <ActionButton action={eraseCustomer} fields={{ id }} label="Erase personal details" confirm="This can't be undone. Erase?" className="abtn-danger" />;
}
