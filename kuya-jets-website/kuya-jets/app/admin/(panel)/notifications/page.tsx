import { and, desc, eq, isNull, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { AdminPagination } from "@/components/admin/AdminPagination";
import { ActionButton } from "@/components/admin/client";
import { Empty, PageTitle, Pill } from "@/components/admin/ui";
import { db, schema } from "@/db";
import { ago, dateTime } from "@/lib/format";
import { pageParam, str } from "@/lib/server/admin-data";
import { requireUser } from "@/lib/server/auth";
import type { NotificationType } from "@/lib/server/notifications";
import { markAllRead, markRead } from "./actions";

export const metadata: Metadata = { title: "Notifications" };
const N = schema.notifications;
const SHORT: Record<NotificationType, string> = { new_inquiry: "New inquiry", low_stock: "Low stock", out_of_stock: "Out of stock", follow_up_due: "Follow-up due" };
type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function Notifications({ searchParams }: { searchParams: SP }) {
  const me = await requireUser();
  const sp = await searchParams;
  const unreadOnly = str(sp.show) === "unread";
  const page = pageParam(sp.page);
  const per = 30;
  const cond = and(eq(N.userId, me.id), unreadOnly ? isNull(N.readAt) : undefined);
  const [rows, [{ total }], [{ unread }]] = await Promise.all([
    db.select().from(N).where(cond).orderBy(desc(N.createdAt)).limit(per).offset((page - 1) * per),
    db.select({ total: sql<number>`count(*)::int` }).from(N).where(cond),
    db.select({ unread: sql<number>`count(*)::int` }).from(N).where(and(eq(N.userId, me.id), isNull(N.readAt))),
  ]);
  return (
    <>
      <PageTitle title="Notifications" actions={unread > 0 ? <ActionButton action={markAllRead} label="Mark all as read" /> : undefined}>
        New inquiries, stock alerts and follow-up reminders. Choose what you get in <Link href="/admin/settings" className="underline">Settings</Link>.
      </PageTitle>
      <nav className="mb-4 flex gap-2" aria-label="Filter">
        <Link href="/admin/notifications" aria-current={!unreadOnly ? "page" : undefined} className={!unreadOnly ? "abtn-primary" : "abtn-ghost"}>All</Link>
        <Link href="/admin/notifications?show=unread" aria-current={unreadOnly ? "page" : undefined} className={unreadOnly ? "abtn-primary" : "abtn-ghost"}>Unread ({unread})</Link>
      </nav>
      {rows.length === 0 ? (
        <Empty title={unreadOnly ? "You're all caught up" : "No notifications yet"}>New inquiries and stock alerts will show up here.</Empty>
      ) : (
        <ul className="divide-y divide-rule rounded-[3px] border-2 border-ink/15 bg-board">
          {rows.map((n) => (
            <li key={n.id} className={`flex flex-wrap items-start gap-3 p-4 ${n.readAt ? "" : "bg-sky/15"}`}>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Pill tone={n.type === "out_of_stock" ? "bad" : n.type === "low_stock" ? "warn" : "info"}>{SHORT[n.type]}</Pill>
                  {!n.readAt && <span className="text-sm font-semibold text-enamel">Unread</span>}
                </div>
                <p className="mt-1 font-semibold">{n.link ? <Link href={n.link} className="hover:underline">{n.title}</Link> : n.title}</p>
                {n.body && <p className="text-sm text-muted">{n.body}</p>}
                <p className="mt-1 text-sm text-muted" title={dateTime(n.createdAt)}>{ago(n.createdAt)}</p>
              </div>
              {!n.readAt && <ActionButton action={markRead} fields={{ id: n.id }} label="Mark as read" />}
            </li>
          ))}
        </ul>
      )}
      <AdminPagination page={page} pages={Math.max(1, Math.ceil(total / per))} total={total} params={sp} basePath="/admin/notifications" noun="notifications" />
    </>
  );
}
