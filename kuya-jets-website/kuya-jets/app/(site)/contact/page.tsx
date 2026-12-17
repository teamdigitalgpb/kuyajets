import type { Metadata } from "next";
import Link from "next/link";
import { ContactOptions } from "@/components/site/ContactOptions";
import { Hours } from "@/components/site/Hours";
import { PageHead } from "@/components/site/PageHead";
import { normalizePhone } from "@/lib/phone";
import { getStore } from "@/lib/server/settings";
import { addressLine, directionsLink, mapEmbed, mapsLink } from "@/lib/store-defaults";

export async function generateMetadata(): Promise<Metadata> {
  const s = await getStore();
  return {
    title: "Visit & contact",
    description: `Find ${s.name} at ${addressLine(s)}. Call ${s.phones.join(" or ")}, message us on Facebook, or send an inquiry.`,
  };
}

export default async function Contact() {
  const s = await getStore();
  return (
    <>
      <PageHead title="Visit & contact">
        <p>We sell in person at the shop. Call, message or send an inquiry to check an item, ask about a repair or have something set aside.</p>
      </PageHead>
      <section className="wrap grid gap-8 py-10 sm:py-14 lg:grid-cols-[1fr_1.3fr]">
        <div className="space-y-6">
          <div className="border-2 border-ink bg-board p-6">
            <h2 className="text-4xl">Store address</h2>
            <address className="mt-2 text-lg not-italic">
              {s.addressLine1}
              <br />
              {s.town}, {s.province} {s.postal}
              <br />
              Philippines
            </address>
            <div className="mt-5 flex flex-col gap-3 sm:flex-row">
              <a href={directionsLink(s)} target="_blank" rel="noopener noreferrer" className="btn-jet">Get directions</a>
              <a href={mapsLink(s)} target="_blank" rel="noopener noreferrer" className="btn-ghost">Open in Google Maps</a>
            </div>
          </div>

          <div className="border-2 border-ink bg-board p-6">
            <h2 className="text-4xl">Call or message</h2>
            <dl className="mt-3 space-y-3 text-lg">
              <div>
                <dt className="text-sm font-semibold text-muted">Mobile</dt>
                {s.phones.map((p) => (
                  <dd key={p}><a href={`tel:${normalizePhone(p) ?? p}`} className="font-semibold text-enamel underline hover:text-enamel-deep">{p}</a></dd>
                ))}
              </div>
              {s.facebookUrl && (
                <div><dt className="text-sm font-semibold text-muted">Facebook &amp; Messenger</dt><dd><a href={s.facebookUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-enamel underline hover:text-enamel-deep">{s.name} on Facebook</a></dd></div>
              )}
              {s.email && <div><dt className="text-sm font-semibold text-muted">Email</dt><dd><a href={`mailto:${s.email}`} className="font-semibold text-enamel underline hover:text-enamel-deep">{s.email}</a></dd></div>}
            </dl>
            <div className="mt-5"><ContactOptions store={s} /></div>
            <Link href="/inquire" className="mt-4 inline-flex min-h-11 items-center font-semibold text-enamel underline">Or send a written inquiry</Link>
          </div>

          <div className="border-2 border-ink bg-board p-6">
            <h2 className="text-4xl">Opening hours</h2>
            <div className="mt-2 text-lg"><Hours store={s} /></div>
          </div>
        </div>

        <div className="overflow-hidden border-2 border-ink bg-board">
          <iframe
            title={`Map showing ${s.name} in ${s.town}, ${s.province}`}
            src={mapEmbed(s)}
            className="block h-[360px] w-full sm:h-[460px] lg:h-full lg:min-h-[560px]"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>
      </section>
    </>
  );
}
