/**
 * Role-based access control. Safe to import on the client (for hiding buttons),
 * but every server action and admin page re-checks on the server.
 *
 *  - Owner: everything.
 *  - Admin: everything except staff management.
 *  - Staff: the STAFF_BASE permissions plus whatever extra the owner grants
 *    from STAFF_GRANTABLE. Cost prices and margins are never visible to staff.
 */
export const PERMISSIONS = {
  "dashboard.view": "See the overview",
  "products.view": "See products and stock levels",
  "products.edit": "Add and edit products, photos and compatibility",
  "products.archive": "Archive and delete products",
  "catalog.manage": "Manage categories and brands",
  "stock.move": "Record stock in and stock out",
  "stock.adjust": "Correct stock counts (adjustments)",
  "cost.view": "See cost prices and margins",
  "customers.view": "See customers",
  "customers.edit": "Edit and merge customers",
  "inquiries.view": "See inquiries",
  "inquiries.manage": "Update inquiries, add notes and follow-ups",
  "sales.view": "See sales records",
  "sales.record": "Record sales",
  "sales.void": "Void sales (returns stock)",
  "reports.view": "See reports and analytics",
  "logs.view": "See the activity log",
  "staff.manage": "Manage staff accounts",
  "settings.manage": "Change store settings",
} as const;

export type Permission = keyof typeof PERMISSIONS;
export type Role = "owner" | "admin" | "staff";

const ALL = Object.keys(PERMISSIONS) as Permission[];

export const STAFF_BASE: Permission[] = [
  "dashboard.view",
  "products.view",
  "inquiries.view",
  "inquiries.manage",
  "customers.view",
];

/** What the owner may additionally grant to a Staff account. */
export const STAFF_GRANTABLE: Permission[] = [
  "products.edit",
  "catalog.manage",
  "stock.move",
  "stock.adjust",
  "customers.edit",
  "sales.view",
  "sales.record",
  "reports.view",
];

export const ROLE_LABEL: Record<Role, string> = { owner: "Owner", admin: "Administrator", staff: "Staff" };

export function permissionsFor(role: Role, extra: readonly string[] = []): Set<Permission> {
  if (role === "owner") return new Set(ALL);
  if (role === "admin") return new Set(ALL.filter((p) => p !== "staff.manage"));
  const granted = extra.filter((p): p is Permission => (STAFF_GRANTABLE as string[]).includes(p));
  return new Set([...STAFF_BASE, ...granted]);
}

export function can(user: { role: Role; permissions: readonly string[] } | null | undefined, p: Permission) {
  return !!user && permissionsFor(user.role, user.permissions).has(p);
}
