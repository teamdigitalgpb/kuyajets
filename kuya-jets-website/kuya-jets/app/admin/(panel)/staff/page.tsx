import { asc } from "drizzle-orm";
import type { Metadata } from "next";
import { Dialog } from "@/components/admin/client";
import { EditStaffForm, NewStaffForm } from "@/components/admin/StaffForms";
import { PageTitle, Panel, Pill, TableWrap } from "@/components/admin/ui";
import { db, schema } from "@/db";
import { ago } from "@/lib/format";
import { PERMISSIONS, ROLE_LABEL, STAFF_BASE, type Permission } from "@/lib/permissions";
import { requireUser } from "@/lib/server/auth";

export const metadata: Metadata = { title: "Staff management" };
const U = schema.users;

export default async function Staff() {
  const me = await requireUser("staff.manage");
  const users = await db
    .select({ id: U.id, name: U.name, email: U.email, role: U.role, permissions: U.permissions, active: U.active, mustChangePassword: U.mustChangePassword, lastLoginAt: U.lastLoginAt })
    .from(U)
    .orderBy(asc(U.active), asc(U.name));
  users.sort((a, b) => Number(b.active) - Number(a.active));
  return (
    <>
      <PageTitle title="Staff management">
        Everyone who can sign in to this admin. Owners manage accounts; Administrators run the store; Staff only get what you tick. Deactivating an account signs the person out immediately and keeps their history.
      </PageTitle>
      <Panel title="Add an account" className="mb-6">
        <NewStaffForm />
      </Panel>
      <TableWrap>
        <table className="tbl">
          <thead><tr><th>Name</th><th>Role</th><th>Can also</th><th>Last sign-in</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className={u.active ? "" : "opacity-60"}>
                <td>
                  <p className="font-semibold">{u.name}{u.id === me.id && <span className="font-normal text-muted"> (you)</span>}</p>
                  <p className="text-sm text-muted">{u.email}</p>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {!u.active && <Pill tone="bad">Deactivated</Pill>}
                    {u.mustChangePassword && u.active && <Pill tone="warn">Temporary password</Pill>}
                  </div>
                </td>
                <td>{ROLE_LABEL[u.role]}</td>
                <td className="max-w-[22rem] text-sm text-muted">
                  {u.role === "staff"
                    ? u.permissions.filter((p) => !STAFF_BASE.includes(p as Permission)).map((p) => PERMISSIONS[p as Permission] ?? p).join("; ") || "Only the basics"
                    : "Everything" + (u.role === "admin" ? " except staff accounts" : "")}
                </td>
                <td className="whitespace-nowrap text-sm">{u.lastLoginAt ? ago(u.lastLoginAt) : "Never"}</td>
                <td className="text-right">
                  <Dialog trigger="Edit" title={`Edit ${u.name}`}>
                    <EditStaffForm u={u} isMe={u.id === me.id} />
                  </Dialog>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableWrap>
    </>
  );
}
