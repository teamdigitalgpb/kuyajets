import type { Metadata } from "next";
import { MotionConfig } from "framer-motion";
import { Footer } from "@/components/site/Footer";
import { Header } from "@/components/site/Header";
import { getSettings, getStore } from "@/lib/server/settings";
import { addressLine } from "@/lib/store-defaults";
import { normalizePhone } from "@/lib/phone";

export async function generateMetadata(): Promise<Metadata> {
  const s = await getStore();
  return {
    title: { default: `${s.name} | Motor & auto parts, tires and repair in ${s.town}, ${s.province}`, template: `%s | ${s.name}` },
    description: `${s.tagline} Check prices and stock online, then visit us at ${addressLine(s)}.`,
    openGraph: { type: "website", siteName: s.name, images: ["/logo.png"], locale: "en_PH" },
    alternates: { canonical: "/" },
  };
}

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const { store: s, flags } = await getSettings();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "AutoPartsStore",
    name: s.name,
    description: s.tagline,
    telephone: s.phones.map((p) => normalizePhone(p) ?? p),
    email: s.email || undefined,
    image: `${s.siteUrl}/logo.png`,
    url: s.siteUrl,
    sameAs: [s.facebookUrl].filter(Boolean),
    address: {
      "@type": "PostalAddress",
      streetAddress: s.addressLine1,
      addressLocality: s.town,
      addressRegion: s.province,
      postalCode: s.postal,
      addressCountry: "PH",
    },
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <MotionConfig reducedMotion="user">
        {flags.demoData && (
          <p className="bg-sun px-4 py-2 text-center text-sm font-semibold text-ink">
            Sample data: the products, prices and stock shown here are examples, not the shop&rsquo;s real inventory.
          </p>
        )}
        <Header phone={s.phones[0] ?? ""} />
        <main id="main">{children}</main>
        <Footer store={s} />
      </MotionConfig>
    </>
  );
}
