import Link from "next/link";
import { CategoryGrid } from "@/components/site/CategoryGrid";
import { Hero } from "@/components/site/Hero";
import { ProductCard } from "@/components/site/ProductCard";
import { VisitBand } from "@/components/site/VisitBand";
import { catalogStats, featuredProducts, publicBrands, publicCategories } from "@/lib/server/catalog";
import { getStore } from "@/lib/server/settings";
import type { StoreInfo } from "@/lib/store-defaults";

const reasons = (site: StoreInfo) => [
  { t: "See the stock before you travel", d: "Every listed item shows its price and how many units are in the shop, so you don't make the trip for nothing." },
  { t: "Bike tires and car tires in one stop", d: "Motorcycle tires, car tires, tubes and sealants under one roof in Bantayan." },
  { t: "Parts fitted and repaired here", d: "Buy the part and have it installed. We also handle motorcycle repairs at the shop." },
  { t: "A real person on the phone", d: `Call ${site.phones.join(" or ")}, message us, or send an inquiry about a size, a price or a repair.` },
];

export default async function Home() {
  const [site, featured, categories, brands, stats] = await Promise.all([getStore(), featuredProducts(8), publicCategories(), publicBrands(), catalogStats()]);
  const topCategories = [...categories].sort((a, b) => b.count - a.count).slice(0, 8);
  return (
    <>
      <Hero store={site} featured={featured} total={stats.total} />

      <section className="border-t-[3px] border-ink bg-board" aria-labelledby="intro-h">
        <div className="wrap grid gap-6 py-16 sm:py-24 lg:grid-cols-[1fr_1.1fr] lg:gap-16">
          <h2 id="intro-h" className="sign-h">Your one-stop shop on Bantayan Island.</h2>
          <div className="max-w-[65ch] space-y-4 text-lg text-muted lg:pt-2">
            <p>{site.about}</p>
            <p>This website is our shelf, online: browse what we carry, check the price and stock count, then come in to buy. We don&rsquo;t take orders or payments online.</p>
          </div>
        </div>
      </section>

      <section className="wrap py-16 sm:py-24" aria-labelledby="cat-h">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 id="cat-h" className="sign-h">What we carry</h2>
          <Link href="/products" className="btn-ghost">Browse all {categories.length} categories</Link>
        </div>
        <div className="mt-8"><CategoryGrid categories={topCategories} /></div>
      </section>

      {featured.length > 0 && (
      <section className="border-t-[3px] border-ink bg-board" aria-labelledby="feat-h">
        <div className="wrap py-16 sm:py-24">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 id="feat-h" className="sign-h">Popular at the counter</h2>
              <p className="mt-3 text-lg text-muted">Items riders ask for most, with today&rsquo;s stock.</p>
            </div>
            <Link href="/products" className="btn-ghost">See every product</Link>
          </div>
          <div className="mt-8 grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-4">
            {featured.slice(0, 4).map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        </div>
      </section>
      )}

      {brands.length > 0 && (
        <section className="wrap py-16 sm:py-24" aria-labelledby="brand-h">
          <h2 id="brand-h" className="sign-h">Brands on our shelves</h2>
          <ul className="mt-8 flex flex-wrap gap-2">
            {brands.slice(0, 18).map((b) => (
              <li key={b.slug}>
                <Link href={`/products?brand=${b.slug}`} className="inline-flex min-h-12 items-center gap-2 rounded-[3px] border-2 border-ink bg-board px-4 font-display text-xl font-extrabold uppercase tracking-[0.02em] transition-colors hover:bg-ink hover:text-board">
                  {b.name} <span className="font-sans text-sm font-semibold normal-case opacity-70">{b.count}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="bg-asphalt text-white" aria-labelledby="why-h">
        <div className="wrap py-16 sm:py-24">
          <h2 id="why-h" className="sign-h max-w-3xl">Why riders come to Kuya Jet&rsquo;s</h2>
          <dl className="mt-10 grid border-t-2 border-white/80 sm:grid-cols-2">
            {reasons(site).map((r, i) => (
              <div key={r.t} className={`border-b-2 border-white/25 py-6 sm:pr-10 ${i % 2 ? "sm:border-l-2 sm:pl-10" : ""}`}>
                <dt className="font-display text-[1.9rem] font-extrabold uppercase leading-[0.95] text-jet">{r.t}</dt>
                <dd className="mt-3 max-w-[48ch] text-white/80">{r.d}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <VisitBand store={site} />
    </>
  );
}
