import { normalizePhone, waNumber } from "@/lib/phone";
import type { StoreInfo } from "@/lib/store-defaults";

/**
 * Direct contact links. These are plain links (tel:, wa.me, m.me, mailto:) that
 * open the customer's own phone or app. Nothing here is an automated
 * integration; options the store hasn't set up in Settings are simply hidden.
 */
export function ContactOptions({ store: s, message, compact = false, callPrimary = true }: { store: StoreInfo; message?: string; compact?: boolean; callPrimary?: boolean }) {
  const text = message ? encodeURIComponent(message) : "";
  const phone = s.phones[0];
  const links = [
    phone && { href: `tel:${normalizePhone(phone) ?? phone}`, label: `Call ${phone}`, primary: callPrimary },
    s.whatsapp && { href: `https://wa.me/${waNumber(s.whatsapp)}${text ? `?text=${text}` : ""}`, label: "WhatsApp", external: true },
    (s.messengerUrl || s.facebookUrl) && {
      href: s.messengerUrl || s.facebookUrl,
      label: s.messengerUrl ? "Messenger" : "Message on Facebook",
      external: true,
    },
    s.email && { href: `mailto:${s.email}${message ? `?subject=${encodeURIComponent("Inquiry")}&body=${text}` : ""}`, label: "Email" },
  ].filter(Boolean) as { href: string; label: string; primary?: boolean; external?: boolean }[];

  return (
    <div className={`flex flex-wrap gap-2 ${compact ? "" : "sm:gap-3"}`}>
      {links.map((l) => (
        <a
          key={l.label}
          href={l.href}
          {...(l.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          className={l.primary ? "btn-jet" : "btn-ghost"}
        >
          {l.label}
        </a>
      ))}
    </div>
  );
}
