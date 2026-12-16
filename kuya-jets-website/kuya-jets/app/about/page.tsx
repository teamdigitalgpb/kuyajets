import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Chevrons } from "@/components/Chevrons";
import { Reveal } from "@/components/Reveal";
import { addressLine, site } from "@/lib/site";

export const metadata: Metadata = {
  title: "About the shop",
  description: `${site.name} is a motorsports store in Bantayan, Cebu selling motorcycle parts, accessories, motorcycle and car tires, with in-shop repairs.`,
};

const offer = [
  { t: "Motorcycle parts", d: "Brakes, chains, sprockets, plugs, filters and other wear parts." },
  { t: "Motorcycle accessories", d: "Helmets, mirrors, lights and riding gear." },
  { t: "Motorcycle & car tires", d: "Tires for scooters, underbones, sport bikes, cars and light trucks." },
  { t: "Repairs", d: "Motorcycle repair and fitting at the shop." },
];

export default function About() {
  return (
    <>
      <section className="relative isolate overflow-hidden bg-asphalt text-white">
        <Chevrons className="pointer-events-none absolute -right-[15%] top-1/2 -z-10 h-[150%] w-[80%] -translate-y-1/2 text-chevron/10" />
        <div className="wrap grid items-center gap-10 py-14 sm:py-20 md:grid-cols-[1.4fr_1fr]">
          <div>
            <h1 className="text-[2.6rem] font-bold sm:text-6xl">About {site.name}</h1>
            <p className="mt-4 max-w-xl text-lg text-white/75">
              A neighbourhood motorsports store in {site.address.line1}, {site.address.town}. We keep riders and drivers on the island moving with the parts, tires and repairs they need.
            </p>
          </div>
          <Image src="/logo.png" alt="Kuya Jet's logo: a blue rider on a motorcycle between two chevrons" width={200} height={200} className="mx-auto size-44 rounded-full ring-4 ring-white/10 sm:size-52" />
        </div>
      </section>

      <section className="wrap grid gap-12 py-16 sm:py-20 lg:grid-cols-2">
        <Reveal>
          <h2 className="text-4xl font-bold">The shop</h2>
          <div className="mt-4 space-y-4 text-lg text-muted">
            <p>{site.name} is listed on Facebook as a motorsports store and describes itself as a one-stop shop for motorcycle and car tire needs and motorcycle accessories.</p>
            <p>Customers buy in person at the counter. This website lets you look up what we carry, what it costs and how many are in stock before you come in.</p>
          </div>
        </Reveal>
        <Reveal delay={0.08}>
          <h2 className="text-4xl font-bold">What we offer</h2>
          <ul className="mt-4 divide-y divide-steel border-y border-steel">
            {offer.map((o) => (
              <li key={o.t} className="py-4"><p className="text-lg font-semibold">{o.t}</p><p className="text-muted">{o.d}</p></li>
            ))}
          </ul>
        </Reveal>
      </section>

      <section className="border-t border-steel bg-white/60 py-16 sm:py-20">
        <div className="wrap">
          <h2 className="text-4xl font-bold">Why you can trust us</h2>
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {[
              ["A real shop you can walk into", `We're at ${addressLine}. See the product before you pay for it.`],
              ["Prices shown up front", "Every listed item shows its selling price, so there are no surprises at the counter."],
              ["Honest stock counts", "Out-of-stock items stay on the list and are clearly marked, so you know what to ask about."],
            ].map(([t, d], i) => (
              <Reveal key={t} delay={i * 0.06} className="rounded-lg border border-steel bg-white p-6">
                <h3 className="text-2xl font-semibold">{t}</h3>
                <p className="mt-2 text-muted">{d}</p>
              </Reveal>
            ))}
          </div>

          <h2 className="mt-16 text-4xl font-bold">Inside the shop</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            {["Storefront", "Tire wall", "Repair bay"].map((t) => (
              <div key={t} className="grid aspect-[4/3] place-items-center rounded-lg border-2 border-dashed border-steel bg-concrete p-4 text-center text-muted">
                <p><span className="block font-semibold text-ink">{t} photo</span>Add a photo in <code className="text-sm">public/store/</code></p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-sm text-muted">Store photos aren&rsquo;t on the Facebook page yet. These spaces are placeholders.</p>

          <Link href="/contact/" className="btn-jet mt-10">Plan your visit</Link>
        </div>
      </section>
    </>
  );
}
