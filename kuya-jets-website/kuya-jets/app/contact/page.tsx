import type { Metadata } from "next";
import { Hours } from "@/components/Hours";
import { addressLine, directionsLink, mapEmbed, mapsLink, site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Visit & contact",
  description: `Find ${site.name} at ${addressLine}. Call ${site.phone} or message us on Facebook.`,
};

export default function Contact() {
  return (
    <>
      <section className="bg-asphalt text-white">
        <div className="wrap py-12 sm:py-16">
          <h1 className="text-[2.6rem] font-bold sm:text-6xl">Visit &amp; contact</h1>
          <p className="mt-3 max-w-2xl text-lg text-white/75">We sell in person at the shop. Call or message us to check an item, ask about a repair or have something set aside.</p>
        </div>
      </section>

      <section className="wrap grid gap-8 py-10 sm:py-14 lg:grid-cols-[1fr_1.3fr]">
        <div className="space-y-6">
          <div className="rounded-lg border border-steel bg-white p-6">
            <h2 className="text-3xl font-bold">Store address</h2>
            <address className="mt-2 text-lg not-italic">{site.address.line1}<br />{site.address.town}, {site.address.province} {site.address.postal}<br />{site.address.country}</address>
            <div className="mt-5 flex flex-col gap-3 sm:flex-row">
              <a href={directionsLink} target="_blank" rel="noopener noreferrer" className="btn-jet">Get directions</a>
              <a href={mapsLink} target="_blank" rel="noopener noreferrer" className="btn-ghost">Open in Google Maps</a>
            </div>
          </div>

          <div className="rounded-lg border border-steel bg-white p-6">
            <h2 className="text-3xl font-bold">Call or message</h2>
            <dl className="mt-3 space-y-3 text-lg">
              <div><dt className="text-sm text-muted">Mobile</dt><dd><a href={`tel:${site.phoneIntl}`} className="font-semibold text-jet-deep hover:underline">{site.phone}</a></dd></div>
              <div><dt className="text-sm text-muted">Facebook</dt><dd><a href={site.facebook} target="_blank" rel="noopener noreferrer" className="font-semibold text-jet-deep hover:underline">Kuya Jet&rsquo;s on Facebook</a></dd></div>
              {site.email && <div><dt className="text-sm text-muted">Email</dt><dd><a href={`mailto:${site.email}`} className="font-semibold text-jet-deep hover:underline">{site.email}</a></dd></div>}
            </dl>
          </div>

          <div className="rounded-lg border border-steel bg-white p-6">
            <h2 className="text-3xl font-bold">Opening hours</h2>
            <div className="mt-2 text-lg"><Hours /></div>
          </div>
        </div>

        <div className="overflow-hidden rounded-lg border border-steel bg-white">
          <iframe
            title={`Map showing ${site.name} in ${site.address.town}, ${site.address.province}`}
            src={mapEmbed}
            className="block h-[360px] w-full sm:h-[460px] lg:h-full lg:min-h-[560px]"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
          <p className="border-t border-steel px-4 py-3 text-sm text-muted">The pin shows Bantigue, Bantayan. The exact shop location isn&rsquo;t listed online yet, so call us if you can&rsquo;t find it.</p>
        </div>
      </section>
    </>
  );
}
