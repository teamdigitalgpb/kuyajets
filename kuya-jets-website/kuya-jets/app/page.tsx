import Link from "next/link";
import { CategoryGrid } from "@/components/CategoryGrid";
import { Featured } from "@/components/Featured";
import { Hero } from "@/components/Hero";
import { Reveal } from "@/components/Reveal";
import { VisitBand } from "@/components/VisitBand";
import { site } from "@/lib/site";

const reasons = [
  { t: "See the stock before you travel", d: "Every listed item shows its price and how many units are in the shop, so you don't make the trip for nothing." },
  { t: "Bike tires and car tires in one stop", d: "Motorcycle tires, car tires, tubes and sealants under one roof in Bantayan." },
  { t: "Parts fitted and repaired here", d: "Buy the part and have it installed. We also handle motorcycle repairs at the shop." },
  { t: "A real person on the phone", d: `Call ${site.phone} or message our Facebook page and ask about a size, a price or a repair.` },
];

export default function Home() {
  return (
    <>
      <Hero />

      <section className="wrap py-16 sm:py-20" aria-labelledby="intro-h">
        <Reveal className="grid gap-8 lg:grid-cols-[1fr_1.2fr] lg:gap-16">
          <h2 id="intro-h" className="text-[2.2rem] font-bold sm:text-5xl">Your one-stop shop on Bantayan Island.</h2>
          <div className="space-y-4 text-lg text-muted">
            <p>
              <strong className="text-ink">{site.name}</strong> is a motorsports store in Bantigue &amp; Ticad, Bantayan, Cebu. We sell motorcycle parts and accessories, motorcycle and car tires, and we repair motorcycles in the shop.
            </p>
            <p>This website is our shelf, online: browse what we carry, check the price and stock count, then come in to buy. We don&rsquo;t take orders or payments online.</p>
          </div>
        </Reveal>
      </section>

      <section className="border-y border-steel bg-white/60 py-16 sm:py-20" aria-labelledby="cat-h">
        <div className="wrap">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 id="cat-h" className="text-[2.2rem] font-bold sm:text-5xl">What we carry</h2>
            <Link href="/products/" className="btn-ghost">Browse all products</Link>
          </div>
          <div className="mt-8"><CategoryGrid /></div>
        </div>
      </section>

      <section className="wrap py-16 sm:py-20" aria-labelledby="feat-h">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="feat-h" className="text-[2.2rem] font-bold sm:text-5xl">Popular at the counter</h2>
            <p className="mt-2 text-muted">Items riders ask for most, with today&rsquo;s stock.</p>
          </div>
          <Link href="/products/" className="btn-ghost">See every product</Link>
        </div>
        <div className="mt-8"><Featured /></div>
      </section>

      <section className="bg-asphalt py-16 text-white sm:py-20" aria-labelledby="why-h">
        <div className="wrap">
          <h2 id="why-h" className="max-w-xl text-[2.2rem] font-bold sm:text-5xl">Why riders come to Kuya Jet&rsquo;s</h2>
          <div className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2">
            {reasons.map((r, i) => (
              <Reveal key={r.t} delay={i * 0.06} className="border-l-2 border-jet pl-5">
                <h3 className="text-2xl font-semibold">{r.t}</h3>
                <p className="mt-2 text-white/70">{r.d}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <VisitBand />
    </>
  );
}
