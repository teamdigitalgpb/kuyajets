import "server-only";
import { and, eq, isNull, lte, sql } from "drizzle-orm";
import { db, schema, type Executor } from "@/db";
import { permissionsFor, type Permission } from "@/lib/permissions";
import { sendEmail } from "./email";
import { getSettings } from "./settings";

/**
 * In-app notifications, fanned out to each user who should see them, plus
 * optional email. Users choose per type in Admin → Settings → My notifications.
 * In-app is on by default; email is off by default.
 */
export type NotificationType = (typeof schema.notificationType.enumValues)[number];

export const NOTIFICATION_TYPES: Record<NotificationType, { label: string; permission: Permission }> = {
  new_inquiry: { label: "New customer inquiries", permission: "inquiries.view" },
  low_stock: { label: "Low-stock alerts", permission: "products.view" },
  out_of_stock: { label: "Out-of-stock alerts", permission: "products.view" },
  follow_up_due: { label: "Follow-up reminders", permission: "inquiries.manage" },
};

type Msg = { title: string; body?: string; link?: string; onlyUserId?: string | null };

export async function notify(ex: Executor, type: NotificationType, msg: Msg) {
  const users = await ex
    .select({
      id: schema.users.id,
      email: schema.users.email,
      role: schema.users.role,
      permissions: schema.users.permissions,
      prefs: schema.users.notifyPrefs,
    })
    .from(schema.users)
    .where(eq(schema.users.active, true));

  const perm = NOTIFICATION_TYPES[type].permission;
  const targets = users.filter(
    (u) => (msg.onlyUserId ? u.id === msg.onlyUserId : true) && permissionsFor(u.role, u.permissions).has(perm),
  );
  const inApp = targets.filter((u) => u.prefs?.[type]?.app !== false);
  if (inApp.length) {
    await ex.insert(schema.notifications).values(
      inApp.map((u) => ({ userId: u.id, type, title: msg.title, body: msg.body ?? "", link: msg.link ?? "" })),
    );
  }

  const emails = new Set(targets.filter((u) => u.prefs?.[type]?.email === true).map((u) => u.email));
  if (type === "new_inquiry") {
    const { notifications } = await getSettings().catch(() => ({ notifications: { emailRecipients: [] as string[] } }));
    notifications.emailRecipients.forEach((e) => emails.add(e));
  }
  if (emails.size) {
    const site = process.env.NEXT_PUBLIC_SITE_URL ?? "";
    // Email is sent after the response so a slow mail server never blocks saving.
    void sendEmail({
      to: [...emails],
      subject: msg.title,
      text: `${msg.body ?? ""}\n\n${msg.link ? site + msg.link : ""}`.trim(),
    });
  }
}

/**
 * Creates "follow-up due" notifications for follow-ups that are now due and
 * haven't been announced yet. Called when the admin dashboard loads, so no
 * scheduled job is needed; /api/cron/reminders can also be called by a cron.
 */
export async function announceDueFollowUps() {
  const due = await db
    .select({
      id: schema.followUps.id,
      note: schema.followUps.note,
      assignedTo: schema.followUps.assignedTo,
      inquiryId: schema.followUps.inquiryId,
      customerId: schema.followUps.customerId,
      customerName: schema.customers.name,
    })
    .from(schema.followUps)
    .innerJoin(schema.customers, eq(schema.customers.id, schema.followUps.customerId))
    .where(and(isNull(schema.followUps.completedAt), isNull(schema.followUps.notifiedAt), lte(schema.followUps.dueAt, new Date())))
    .limit(50);
  for (const f of due) {
    await db.transaction(async (tx) => {
      // Claim it first so two requests can't announce the same follow-up.
      const claimed = await tx
        .update(schema.followUps)
        .set({ notifiedAt: new Date() })
        .where(and(eq(schema.followUps.id, f.id), isNull(schema.followUps.notifiedAt)))
        .returning({ id: schema.followUps.id });
      if (!claimed.length) return;
      await notify(tx, "follow_up_due", {
        title: `Follow up with ${f.customerName}`,
        body: f.note,
        link: f.inquiryId ? `/admin/inquiries/${f.inquiryId}` : `/admin/customers/${f.customerId}`,
        onlyUserId: f.assignedTo,
      });
    });
  }
  return due.length;
}

export async function unreadCount(userId: string) {
  const [r] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.notifications)
    .where(and(eq(schema.notifications.userId, userId), isNull(schema.notifications.readAt)));
  return r?.n ?? 0;
}
