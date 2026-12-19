"use client";

import { ActionForm } from "@/components/admin/client";
import { Field } from "@/components/ui/form";
import { cancelSale } from "@/app/admin/(panel)/sales/actions";

export function VoidSaleForm({ id }: { id: number }) {
  return (
    <ActionForm action={cancelSale} submitLabel="Void sale" submitClass="abtn-danger">
      {(fe) => (
        <>
          <input type="hidden" name="id" value={id} />
          <Field label="Reason" error={fe.reason}>{(a) => <input {...a} name="reason" maxLength={300} required className="admin-field" />}</Field>
        </>
      )}
    </ActionForm>
  );
}
