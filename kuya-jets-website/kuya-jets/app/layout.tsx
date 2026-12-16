import type { Metadata, Viewport } from "next";
import { MotionConfig } from "framer-motion";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { addressLine, site } from "@/lib/site";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: `${site.name} | Motorcycle parts, tires & repair in Bantayan, Cebu`, template: `%s | ${site.name}` },
  description: `${site.tagline} Check prices and stock online, then visit us at ${addressLine}.`,
  openGraph: { type: "website", siteName: site.name, images: ["/logo.png"], locale: "en_PH" },
  icons: { icon: "/icon.png", apple: "/apple-icon.png" },
};

export const viewport: Viewport = { themeColor: "#26282b", width: "device-width", initialScale: 1 };

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "AutoPartsStore",
  name: site.name,
  description: site.tagline,
  telephone: site.phoneIntl,
  image: `${site.url}/logo.png`,
  url: site.url,
  sameAs: [site.facebook],
  address: {
    "@type": "PostalAddress",
    streetAddress: site.address.line1,
    addressLocality: site.address.town,
    addressRegion: site.address.province,
    postalCode: site.address.postal,
    addressCountry: "PH",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
        <MotionConfig reducedMotion="user">
          <Header />
          <main id="main">{children}</main>
          <Footer />
        </MotionConfig>
      </body>
    </html>
  );
}
