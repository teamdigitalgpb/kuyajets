import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { PageHead } from "@/components/site/PageHead";
import { getStore } from "@/lib/server/settings";
import { addressLine } from "@/lib/store-defaults";

export async function generateMetadata(): Promise<Metadata> {
  const s = await getStore();
  return {
    title: "About the shop",
    description: `${s.name} in ${s.town}, ${s.province} sells motorcycle and car parts, tires and accessories, with in-shop repairs.`,
  };
}

const offer = [
  { t: "Motorcycle parts", d: "Brakes, chains, sprockets, plugs, filters and other wear parts." },
  { t: "Motorcycle accessories", d: "Helmets, mirrors, lights and riding gear." },
  { t: "Motorcycle & car tires", d: "Tires for scooters, underbones, sport bikes, cars and light trucks." },
  { t: "Repairs", d: "Motorcycle repair and fitting at the shop." },
];

const trust = (address: string) => [
  ["A real shop you can walk into", `We're at ${address}. See the product before you pay for it.`],
  ["Prices shown up front", "Every listed item shows its selling price, so there are no surprises at the counter."],
  ["Honest stock counts", "Out-of-stock items stay on the list and are clearly marked, so you know what to ask about."],
];

export default async function About() {
  const site = await getStore();
  return (
    <>
      <PageHead
        title={<>About {site.name}</>}
        aside={
          <div className="hidden border-[3px] border-ink bg-asphalt p-1.5 md:block">
            <Image src="/logo.png" alt="Kuya Jet's logo: a blue rider on a motorcycle between two chevrons" width={200} height={200} className="size-44 lg:size-52" />
          </div>
        }
      >
        <p>
          A neighbourhood motor and auto parts store in {site.addressLine1}, {site.town}. We keep riders and drivers on the island moving with the parts, tires and repairs they need.
        </p>
      </PageHead>

      <section className="wrap grid gap-14 py-16 sm:py-24 lg:grid-cols-2">
        <div>
          <h2 className="sign-h">The shop</h2>
          <div className="mt-5 max-w-[65ch] space-y-4 text-lg text-muted">
            <p>{site.about}</p>
            <p>Customers buy in person at the counter. This website lets you look up what we carry, what it costs and how many are in stock before you come in.</p>
          </div>
        </div>
        <div>
          <h2 className="sign-h">What we offer</h2>
          <ul className="mt-5 border-t-[3px] border-ink">
            {offer.map((o) => (
              <li key={o.t} className="border-b-2 border-ink py-4">
                <p className="font-display text-[1.75rem] font-extrabold uppercase leading-none">{o.t}</p>
                <p className="mt-1 text-muted">{o.d}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="bg-asphalt text-white">
        <div className="wrap py-16 sm:py-24">
          <h2 className="sign-h">Why you can trust us</h2>
          <dl className="mt-10 grid border-t-2 border-white/80 md:grid-cols-3">
            {trust(addressLine(site)).map(([t, d], i) => (
              <div key={t} className={`border-b-2 border-white/25 py-6 md:pr-8 ${i ? "md:border-l-2 md:pl-8" : ""}`}>
                <dt className="font-display text-[1.9rem] font-extrabold uppercase leading-[0.95] text-jet">{t}</dt>
                <dd className="mt-3 text-white/80">{d}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="wrap py-16 sm:py-24">
        <h2 className="sign-h">Inside the shop</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          {["Storefront", "Tire wall", "Repair bay"].map((t) => (
            <div key={t} className="grid aspect-[4/3] place-items-center border-2 border-dashed border-ink bg-board p-4 text-center text-muted">
              <p><span className="block font-display text-2xl font-extrabold uppercase text-ink">{t} photo</span>Add a photo in <code className="text-sm">public/store/</code> and update this page</p>
            </div>
          ))}
        </div>
        <p className="mt-4 text-sm text-muted">Store photos aren&rsquo;t on the Facebook page yet. These spaces are placeholders.</p>

        <Link href="/contact" className="btn-jet mt-10">Plan your visit</Link>
      </section>
    </>
  );
}
