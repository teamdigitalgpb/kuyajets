"use client";

import { useState } from "react";
import { ActionButton, ActionForm } from "@/components/admin/client";
import { Field } from "@/components/ui/form";
import { addFollowUp, addInquiryNote, assignInquiry, completeFollowUp, updateInquiryStatus } from "@/app/admin/(panel)/inquiries/actions";
import { INQUIRY_STATUS_LABEL, INQUIRY_STATUSES, type InquiryStatus } from "@/lib/inquiry-status";

export function StatusForm({ id, status, outcome, reservedQty, hasProduct, maxReserve }: { id: number; status: InquiryStatus; outcome: string; reservedQty: number; hasProduct: boolean; maxReserve: number }) {
  const [s, setS] = useState<InquiryStatus>(status);
  return (
    <ActionForm action={updateInquiryStatus} submitLabel="Update status">
      {(fe) => (
        <>
          <input type="hidden" name="id" value={id} />
          <Field label="Status" error={fe.status}>
            {(a) => (
              <select {...a} name="status" value={s} onChange={(e) => setS(e.target.value as InquiryStatus)} className="admin-field">
                {INQUIRY_STATUSES.map((x) => <option key={x} value={x}>{INQUIRY_STATUS_LABEL[x]}</option>)}
              </select>
            )}
          </Field>
          {s === "reserved" && hasProduct && (
            <Field label="Hold stock for this customer" optional error={fe.reserveQty} hint={`Held units disappear from “available” on the website until the sale is recorded or the hold is released. Up to ${maxReserve + reservedQty} can be held.`}>
              {(a) => <input {...a} name="reserveQty" type="number" min={0} max={maxReserve + reservedQty} defaultValue={reservedQty} className="admin-field" />}
            </Field>
          )}
          {(s === "completed" || s === "cancelled") && (
            <Field label="Outcome" optional error={fe.outcome} hint={s === "cancelled" ? "Why it didn't go ahead (price, no stock, bought elsewhere…)" : "What happened"}>
              {(a) => <input {...a} name="outcome" defaultValue={outcome} maxLength={500} className="admin-field" />}
            </Field>
          )}
          {reservedQty > 0 && s !== "reserved" && <p className="text-sm text-muted">This will release the {reservedQty} reserved unit(s) back to stock.</p>}
        </>
      )}
    </ActionForm>
  );
}

export function AssignForm({ id, assignedTo, staff }: { id: number; assignedTo: string | null; staff: { id: string; name: string }[] }) {
  return (
    <ActionForm action={assignInquiry} submitLabel="Assign" submitClass="abtn-ghost" className="flex items-end gap-2">
      {() => (
        <>
          <input type="hidden" name="id" value={id} />
          <label className="min-w-0 flex-1">
            <span className="mb-1 block font-semibold">Assigned to</span>
            <select name="assignedTo" defaultValue={assignedTo ?? ""} className="admin-field">
              <option value="">Nobody yet</option>
              {staff.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
          </label>
        </>
      )}
    </ActionForm>
  );
}

export function NoteForm({ id }: { id: number }) {
  return (
    <ActionForm action={addInquiryNote} submitLabel="Add to timeline" reset>
      {(fe) => (
        <>
          <input type="hidden" name="id" value={id} />
          <Field label="Note" error={fe.body} hint="Internal only. Customers never see notes.">
            {(a) => <textarea {...a} name="body" rows={3} maxLength={2000} className="admin-field py-2" />}
          </Field>
          <fieldset className="flex flex-wrap gap-4 text-sm">
            <legend className="sr-only">Kind of note</legend>
            <label className="flex items-center gap-2"><input type="radio" name="kind" value="note" defaultChecked className="accent-enamel" /> Internal note</label>
            <label className="flex items-center gap-2"><input type="radio" name="kind" value="contact" className="accent-enamel" /> I contacted the customer</label>
          </fieldset>
        </>
      )}
    </ActionForm>
  );
}

export function FollowUpForm({ inquiryId, customerId, staff, me, defaultDue }: { inquiryId?: number; customerId: number; staff: { id: string; name: string }[]; me: string; defaultDue: string }) {
  return (
    <ActionForm action={addFollowUp} submitLabel="Schedule follow-up" reset submitClass="abtn-ghost">
      {(fe) => (
        <>
          {inquiryId && <input type="hidden" name="inquiryId" value={inquiryId} />}
          <input type="hidden" name="customerId" value={customerId} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="When" error={fe.dueAt}>{(a) => <input {...a} name="dueAt" type="datetime-local" defaultValue={defaultDue} required className="admin-field" />}</Field>
            <Field label="Who">{(a) => <select {...a} name="assignedTo" defaultValue={me} className="admin-field">{staff.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select>}</Field>
          </div>
          <Field label="What to do" optional error={fe.note}>{(a) => <input {...a} name="note" maxLength={500} placeholder="e.g. Call when the delivery arrives" className="admin-field" />}</Field>
        </>
      )}
    </ActionForm>
  );
}

export function DoneButton({ id }: { id: number }) {
  return <ActionButton action={completeFollowUp} fields={{ id }} label="Mark done" className="abtn-ghost min-h-8 px-2 text-xs" />;
}
