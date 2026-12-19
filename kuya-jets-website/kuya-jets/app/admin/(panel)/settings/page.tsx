import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { MyNotificationsForm, OperationsForm, PasswordForm, StoreForm } from "@/components/admin/SettingsForms";
import { Notice, PageTitle, Panel } from "@/components/admin/ui";
import { db, schema } from "@/db";
import { can, permissionsFor, ROLE_LABEL } from "@/lib/permissions";
import { requireUser } from "@/lib/server/auth";
import { emailConfigured } from "@/lib/server/email";
import { NOTIFICATION_TYPES, type NotificationType } from "@/lib/server/notifications";
import { PASSWORD_RULES } from "@/lib/server/password";
import { getSettings } from "@/lib/server/settings";

export const metadata: Metadata = { title: "Settings" };

export default async function Settings() {
  const me = await requireUser();
  const [[row], settings] = await Promise.all([
    db.select({ prefs: schema.users.notifyPrefs }).from(schema.users).where(eq(schema.users.id, me.id)),
    getSettings(),
  ]);
  const perms = permissionsFor(me.role, me.permissions);
  const types = (Object.entries(NOTIFICATION_TYPES) as [NotificationType, (typeof NOTIFICATION_TYPES)[NotificationType]][])
    .filter(([, t]) => perms.has(t.permission))
    .map(([key, t]) => ({ key, label: t.label }));
  const manage = can(me, "settings.manage");
  const emailReady = emailConfigured();
  return (
    <>
      <PageTitle title="Settings">
        Signed in as <strong>{me.name}</strong> ({me.email}), {ROLE_LABEL[me.role]}.
      </PageTitle>
      <div className="grid grid-cols-1 gap-6">
        <section id="password" className="scroll-mt-24">
          <Panel title="Change your password">
            {me.mustChangePassword && <div className="mb-4"><Notice tone="warn">You&rsquo;re using a temporary password. Set your own now.</Notice></div>}
            <PasswordForm rules={PASSWORD_RULES} />
          </Panel>
        </section>
        <Panel title="My notifications">
          <MyNotificationsForm types={types} prefs={row?.prefs ?? {}} emailReady={emailReady} />
        </Panel>
        {manage && (
          <>
            <Panel title="Store information on the website">
              <StoreForm s={settings.store} />
            </Panel>
            <Panel title="Stock, sales and email">
              <OperationsForm lowStock={settings.inventory.defaultLowStock} refPrefix={settings.sales.refPrefix} recipients={settings.notifications.emailRecipients} emailReady={emailReady} />
            </Panel>
          </>
        )}
      </div>
    </>
  );
}
