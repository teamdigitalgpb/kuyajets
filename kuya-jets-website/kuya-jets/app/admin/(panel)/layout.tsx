import { and, eq, sql } from "drizzle-orm";
import Link from "next/link";
import { AdminShell, type NavItem } from "@/components/admin/AdminShell";
import { Toaster } from "@/components/admin/client";
import { db, schema } from "@/db";
import { can, ROLE_LABEL, type Permission } from "@/lib/permissions";
import { requireUser } from "@/lib/server/auth";
import { announceDueFollowUps, unreadCount } from "@/lib/server/notifications";
import { getSettings } from "@/lib/server/settings";

const NAV: (NavItem & { perm: Permission | null })[] = [
  { href: "/admin", label: "Overview", perm: "dashboard.view" },
  { href: "/admin/inventory", label: "Inventory", perm: "products.view" },
  { href: "/admin/products", label: "Products", perm: "products.view" },
  { href: "/admin/categories", label: "Categories", perm: "catalog.manage" },
  { href: "/admin/brands", label: "Brands", perm: "catalog.manage" },
  { href: "/admin/customers", label: "Customers", perm: "customers.view" },
  { href: "/admin/inquiries", label: "Customer inquiries", perm: "inquiries.view" },
  { href: "/admin/sales", label: "Sales records", perm: "sales.view" },
  { href: "/admin/stock-history", label: "Stock history", perm: "products.view" },
  { href: "/admin/reports", label: "Reports & analytics", perm: "reports.view" },
  { href: "/admin/staff", label: "Staff management", perm: "staff.manage" },
  { href: "/admin/activity", label: "Activity log", perm: "logs.view" },
  { href: "/admin/settings", label: "Settings", perm: null },
];

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  // Turn due follow-ups into notifications (cheap; no background job needed).
  await announceDueFollowUps();
  const [unread, [newInq], { flags }] = await Promise.all([
    unreadCount(user.id),
    db.select({ n: sql<number>`count(*)::int` }).from(schema.inquiries).where(and(eq(schema.inquiries.status, "new"))),
    getSettings(),
  ]);
  const nav = NAV.filter((n) => !n.perm || can(user, n.perm)).map(({ perm: _p, ...n }) =>
    n.href === "/admin/inquiries" ? { ...n, badge: newInq?.n ?? 0 } : n,
  );
  return (
    <AdminShell
      nav={nav}
      user={{ name: user.name, role: ROLE_LABEL[user.role] }}
      unread={unread}
      banner={
        <>
          {flags.demoData && (
            <p className="bg-sun px-4 py-2 text-center text-sm font-semibold text-ink">
              Sample data is loaded. Remove it before going live (see the README, “Going live”).
            </p>
          )}
          {user.mustChangePassword && (
            <p className="bg-enamel px-4 py-2 text-center text-sm font-semibold text-white">
              You&rsquo;re using a temporary password. <Link href="/admin/settings#password" className="underline">Set your own password</Link>.
            </p>
          )}
        </>
      }
    >
      {children}
      <Toaster />
    </AdminShell>
  );
}
