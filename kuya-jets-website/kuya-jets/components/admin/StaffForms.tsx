"use client";

import { useState } from "react";
import { ActionForm } from "@/components/admin/client";
import { Field } from "@/components/ui/form";
import { createStaff, resetStaffPassword, updateStaff } from "@/app/admin/(panel)/staff/actions";
import { PERMISSIONS, ROLE_LABEL, STAFF_BASE, STAFF_GRANTABLE, type Role } from "@/lib/permissions";

function PermissionPicker({ role, granted }: { role: Role; granted: string[] }) {
  if (role === "owner") return <p className="text-sm text-muted">Owners can do everything, including managing staff accounts.</p>;
  if (role === "admin") return <p className="text-sm text-muted">Administrators can do everything except manage staff accounts.</p>;
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-1 font-semibold">What this staff member can do</legend>
      <p className="text-sm text-muted">Always: {STAFF_BASE.map((p) => PERMISSIONS[p].toLowerCase()).join("; ")}. Staff never see cost prices.</p>
      <div className="grid gap-1.5 sm:grid-cols-2">
        {STAFF_GRANTABLE.map((p) => (
          <label key={p} className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="permissions" value={p} defaultChecked={granted.includes(p)} className="mt-0.5 size-4 accent-enamel" />
            {PERMISSIONS[p]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function OneTimePassword({ password }: { password: string }) {
  return (
    <div className="rounded-[3px] border-2 border-go bg-go/5 p-3" role="status">
      <p className="font-semibold">Temporary password (shown once):</p>
      <p className="mt-1 select-all font-mono text-lg">{password}</p>
      <p className="mt-1 text-sm text-muted">Give it to the person directly (not in a group chat). They&rsquo;ll be asked to set their own password after signing in.</p>
    </div>
  );
}

export function NewStaffForm() {
  const [role, setRole] = useState<Role>("staff");
  const [pw, setPw] = useState<string | null>(null);
  return (
    <div className="grid gap-3">
      {pw && <OneTimePassword password={pw} />}
      <ActionForm action={createStaff} submitLabel="Create account" reset onSuccess={(d) => d && setPw(d.password)} className="grid gap-4 sm:grid-cols-3">
        {(fe) => (
          <>
            <Field label="Name" error={fe.name}>{(a) => <input {...a} name="name" maxLength={80} className="admin-field" />}</Field>
            <Field label="Email (used to sign in)" error={fe.email}>{(a) => <input {...a} name="email" type="email" maxLength={120} className="admin-field" />}</Field>
            <Field label="Role">{(a) => <select {...a} name="role" value={role} onChange={(e) => setRole(e.target.value as Role)} className="admin-field">{(Object.keys(ROLE_LABEL) as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select>}</Field>
            <div className="sm:col-span-3"><PermissionPicker role={role} granted={["sales.record", "sales.view", "stock.move"]} /></div>
          </>
        )}
      </ActionForm>
    </div>
  );
}

export function EditStaffForm({ u, isMe }: { u: { id: string; name: string; email: string; role: Role; permissions: string[]; active: boolean }; isMe: boolean }) {
  const [role, setRole] = useState<Role>(u.role);
  const [pw, setPw] = useState<string | null>(null);
  return (
    <div className="grid gap-3">
      <ActionForm action={updateStaff} submitLabel="Save" submitClass="abtn-primary" className="grid gap-4 sm:grid-cols-3">
        {(fe) => (
          <>
            <input type="hidden" name="id" value={u.id} />
            <Field label="Name" error={fe.name}>{(a) => <input {...a} name="name" defaultValue={u.name} maxLength={80} className="admin-field" />}</Field>
            <Field label="Role">{(a) => <select {...a} name="role" value={role} disabled={isMe} onChange={(e) => setRole(e.target.value as Role)} className="admin-field">{(Object.keys(ROLE_LABEL) as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select>}</Field>
            {isMe && <input type="hidden" name="role" value={u.role} />}
            <label className="flex items-center gap-2 self-end pb-2"><input type="checkbox" name="active" defaultChecked={u.active} disabled={isMe} className="size-5 accent-enamel" /> Account active</label>
            {isMe && <input type="hidden" name="active" value="on" />}
            <div className="sm:col-span-3"><PermissionPicker role={role} granted={u.permissions} /></div>
          </>
        )}
      </ActionForm>
      {!isMe && (
        <div className="border-t border-rule pt-3">
          <p className="mb-2 text-sm text-muted">Forgot their password? Resetting signs them out everywhere and gives you a new temporary password.</p>
          <ActionForm action={resetStaffPassword} submitLabel="Reset password" submitClass="abtn-ghost" stayOpen onSuccess={(d) => d && setPw(d.password)}>
            {() => <input type="hidden" name="id" value={u.id} />}
          </ActionForm>
        </div>
      )}
      {pw && <OneTimePassword password={pw} />}
    </div>
  );
}
