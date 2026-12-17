"use client";

import { ActionForm } from "@/components/admin/client";
import { Field } from "@/components/ui/form";
import { changePassword, saveMyNotifications, saveOperations, saveStore } from "@/app/admin/(panel)/settings/actions";
import type { StoreInfo } from "@/lib/store-defaults";

export function PasswordForm({ rules }: { rules: string }) {
  return (
    <ActionForm action={changePassword} submitLabel="Change password" reset className="grid max-w-md gap-4">
      {(fe) => (
        <>
          <Field label="Current password" error={fe.current}>{(a) => <input {...a} name="current" type="password" autoComplete="current-password" className="admin-field" />}</Field>
          <Field label="New password" error={fe.next} hint={rules}>{(a) => <input {...a} name="next" type="password" autoComplete="new-password" className="admin-field" />}</Field>
          <Field label="Type the new password again" error={fe.confirm}>{(a) => <input {...a} name="confirm" type="password" autoComplete="new-password" className="admin-field" />}</Field>
        </>
      )}
    </ActionForm>
  );
}

export function MyNotificationsForm({ types, prefs, emailReady }: { types: { key: string; label: string }[]; prefs: Record<string, { app?: boolean; email?: boolean } | undefined>; emailReady: boolean }) {
  return (
    <ActionForm action={saveMyNotifications} submitLabel="Save notification settings">
      {() => (
        <>
          <table className="tbl max-w-xl">
            <thead><tr><th>Tell me about</th><th className="text-center">In the admin</th><th className="text-center">By email</th></tr></thead>
            <tbody>
              {types.map((t) => (
                <tr key={t.key}>
                  <td>{t.label}</td>
                  <td className="text-center"><input type="checkbox" name={`${t.key}.app`} defaultChecked={prefs[t.key]?.app !== false} aria-label={`${t.label} in the admin`} className="size-5 accent-enamel" /></td>
                  <td className="text-center"><input type="checkbox" name={`${t.key}.email`} defaultChecked={prefs[t.key]?.email === true} disabled={!emailReady} aria-label={`${t.label} by email`} className="size-5 accent-enamel" /></td>
                </tr>
              ))}
            </tbody>
          </table>
          {!emailReady && <p className="text-sm text-muted">Email is not set up on this server yet, so only in-admin notifications are available. See the README, &ldquo;Email notifications&rdquo;.</p>}
        </>
      )}
    </ActionForm>
  );
}

export function StoreForm({ s }: { s: StoreInfo }) {
  return (
    <ActionForm action={saveStore} submitLabel="Save store information" className="grid gap-4 md:grid-cols-2">
      {(fe) => (
        <>
          <Field label="Store name" error={fe.name}>{(a) => <input {...a} name="name" defaultValue={s.name} maxLength={80} className="admin-field" />}</Field>
          <Field label="Registered business name" optional error={fe.legalName} hint="As on your DTI/BIR registration. Shown in the privacy notice.">{(a) => <input {...a} name="legalName" defaultValue={s.legalName} maxLength={120} className="admin-field" />}</Field>
          <Field label="Tagline" className="md:col-span-2" error={fe.tagline}>{(a) => <input {...a} name="tagline" defaultValue={s.tagline} maxLength={200} className="admin-field" />}</Field>
          <Field label="About the store" className="md:col-span-2" error={fe.about}>{(a) => <textarea {...a} name="about" defaultValue={s.about} rows={4} maxLength={2000} className="admin-field" />}</Field>
          <Field label="Services" hint="One per line." error={fe.services}>{(a) => <textarea {...a} name="services" defaultValue={s.services.join("\n")} rows={5} className="admin-field" />}</Field>
          <Field label="Opening hours" hint={`One line each: Days | Time, e.g. "Monday to Saturday | 8:00 AM – 5:30 PM".`} error={fe.hours}>{(a) => <textarea {...a} name="hours" defaultValue={s.hours.map((h) => `${h.days} | ${h.time}`).join("\n")} rows={5} className="admin-field" />}</Field>
          <Field label="Street / barangay" error={fe.addressLine1}>{(a) => <input {...a} name="addressLine1" defaultValue={s.addressLine1} className="admin-field" />}</Field>
          <Field label="Town" error={fe.town}>{(a) => <input {...a} name="town" defaultValue={s.town} className="admin-field" />}</Field>
          <Field label="Province" error={fe.province}>{(a) => <input {...a} name="province" defaultValue={s.province} className="admin-field" />}</Field>
          <Field label="Postal code" error={fe.postal}>{(a) => <input {...a} name="postal" defaultValue={s.postal} inputMode="numeric" className="admin-field" />}</Field>
          <Field label="Map location" className="md:col-span-2" error={fe.mapQuery} hint="The map pin as latitude,longitude (from Google Maps: right-click the pin and copy the numbers) or a search text.">{(a) => <input {...a} name="mapQuery" defaultValue={s.mapQuery} className="admin-field" />}</Field>
          <Field label="Phone numbers" hint="One per line. The first is used for the Call buttons." error={fe.phones}>{(a) => <textarea {...a} name="phones" defaultValue={s.phones.join("\n")} rows={3} className="admin-field" />}</Field>
          <Field label="WhatsApp number" optional hint="Leave empty to hide the WhatsApp button." error={fe.whatsapp}>{(a) => <input {...a} name="whatsapp" defaultValue={s.whatsapp} inputMode="tel" className="admin-field" />}</Field>
          <Field label="Email address" optional hint="Leave empty to hide email on the website." error={fe.email}>{(a) => <input {...a} name="email" type="email" defaultValue={s.email} className="admin-field" />}</Field>
          <Field label="Facebook page link" error={fe.facebookUrl}>{(a) => <input {...a} name="facebookUrl" type="url" defaultValue={s.facebookUrl} className="admin-field" />}</Field>
          <Field label="Messenger link" optional hint="An m.me link if the page has a username, otherwise the Facebook page link." error={fe.messengerUrl}>{(a) => <input {...a} name="messengerUrl" type="url" defaultValue={s.messengerUrl} className="admin-field" />}</Field>
          <Field label="Website address" hint="Used in links, the sitemap and social previews." error={fe.siteUrl}>{(a) => <input {...a} name="siteUrl" type="url" defaultValue={s.siteUrl} className="admin-field" />}</Field>
        </>
      )}
    </ActionForm>
  );
}

export function OperationsForm({ lowStock, refPrefix, recipients, emailReady }: { lowStock: number; refPrefix: string; recipients: string[]; emailReady: boolean }) {
  return (
    <ActionForm action={saveOperations} submitLabel="Save" className="grid gap-4 md:grid-cols-3">
      {(fe) => (
        <>
          <Field label="Low-stock level" error={fe.defaultLowStock} hint="A product counts as low on stock at or below this many units, unless the product has its own level.">{(a) => <input {...a} name="defaultLowStock" type="number" min={0} defaultValue={lowStock} className="admin-field" />}</Field>
          <Field label="Sale number prefix" error={fe.refPrefix} hint={`Sale numbers look like ${refPrefix}-2026-000123.`}>{(a) => <input {...a} name="refPrefix" defaultValue={refPrefix} maxLength={6} className="admin-field uppercase" />}</Field>
          <Field label="Also email new inquiries to" optional error={fe.emailRecipients} hint={emailReady ? "One email per line, e.g. the shop's Gmail." : "Email is not set up on this server yet; these are saved for when it is."}>{(a) => <textarea {...a} name="emailRecipients" defaultValue={recipients.join("\n")} rows={3} className="admin-field" />}</Field>
        </>
      )}
    </ActionForm>
  );
}
