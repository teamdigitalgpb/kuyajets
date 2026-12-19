import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ContactOptions } from "@/components/site/ContactOptions";
import { Gallery } from "@/components/site/Gallery";
import { ProductArt } from "@/components/site/ProductArt";
import { ProductCard } from "@/components/site/ProductCard";
import { StockBadge } from "@/components/site/StockBadge";
import { dateTime, peso } from "@/lib/format";
import { productBySlug, relatedProducts } from "@/lib/server/catalog";
import { getStore } from "@/lib/server/settings";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const p = await productBySlug((await params).slug);
  if (!p) return { title: "Product not found" };
  const desc = (p.description || `${p.name}${p.brand ? ` by ${p.brand}` : ""}, ${p.category}.`).slice(0, 155);
  return {
    title: `${p.name}${p.brand ? ` (${p.brand})` : ""}`,
    description: `${peso(p.price)} · ${desc}`,
    alternates: { canonical: `/products/${p.slug}` },
    openGraph: { title: p.name, description: desc, images: p.images[0] ? [p.images[0].src] : ["/logo.png"] },
  };
}

const VEHICLE_LABEL = { motorcycle: "Motorcycle", car: "Car", universal: "Universal" } as const;

export default async function ProductPage({ params }: { params: Params }) {
  const p = await productBySlug((await params).slug);
  if (!p) notFound();
  const [related, store] = await Promise.all([relatedProducts(p.id, p.categoryId), getStore()]);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    sku: p.sku,
    description: p.description || undefined,
    brand: p.brand ? { "@type": "Brand", name: p.brand } : undefined,
    category: p.category,
    image: p.images.map((i) => (i.src.startsWith("http") ? i.src : `${store.siteUrl}${i.src}`)),
    offers: {
      "@type": "Offer",
      price: p.price.toFixed(2),
      priceCurrency: "PHP",
      availability: p.available > 0 ? "https://schema.org/InStoreOnly" : "https://schema.org/OutOfStock",
      availableAtOrFrom: { "@type": "Place", name: store.name },
      url: `${store.siteUrl}/products/${p.slug}`,
    },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <nav aria-label="Breadcrumb" className="wrap pt-6 text-sm text-muted">
        <ol className="flex flex-wrap gap-1">
          <li><Link href="/products" className="underline hover:text-enamel">Products</Link> /</li>
          <li><Link href={`/products?category=${p.categorySlug}`} className="underline hover:text-enamel">{p.category}</Link> /</li>
          <li aria-current="page" className="text-ink">{p.name}</li>
        </ol>
      </nav>

      <section className="wrap grid gap-8 py-6 sm:py-10 lg:grid-cols-[1.05fr_1fr] lg:gap-12">
        <div>
          {p.images.length ? (
            <Gallery images={p.images} name={p.name} />
          ) : (
            <div className="relative grid aspect-[4/3] place-items-center border-2 border-ink bg-whitewash text-enamel/70">
              <ProductArt category={p.category} className="h-2/3 w-2/3" />
              <span className="absolute bottom-3 left-4 text-sm text-muted">Photo coming soon</span>
            </div>
          )}
        </div>

        <div>
          <p className="text-muted">
            {p.brand && <><Link href={`/products?brand=${p.brandSlug}`} className="font-bold text-enamel hover:underline">{p.brand}</Link> <span aria-hidden="true">/</span> </>}
            {p.category}
          </p>
          <h1 className="mt-2 font-sans text-3xl font-bold normal-case leading-tight tracking-normal sm:text-4xl">{p.name}</h1>
          <p className="mt-2 text-sm text-muted">SKU <span className="font-semibold text-ink">{p.sku}</span></p>

          <div className="mt-6 border-[3px] border-ink bg-board">
            <div className="flex flex-wrap items-end justify-between gap-4 p-5">
              <div>
                <p className="font-display text-6xl font-black leading-none">{peso(p.price)}</p>
                <p className="mt-2 text-muted">
                  {p.available > 0 ? <><span className="font-semibold text-ink">{p.available}</span> {p.available === 1 ? "unit" : "units"} available in store</> : "None available in the shop right now"}
                </p>
              </div>
              <StockBadge status={p.status} />
            </div>
            <div className="grid gap-3 border-t-[3px] border-ink p-5">
              <Link href={`/inquire?product=${p.id}`} className="btn-jet w-full text-lg">
                {p.available > 0 ? "Inquire now" : "Ask when it's back"}
              </Link>
              <ContactOptions store={store} message={`Hi ${store.name}, I'm asking about ${p.name} (SKU ${p.sku}).`} compact callPrimary={false} />
            </div>
            <p className="border-t-2 border-rule px-5 py-3 text-sm text-muted">
              Buy and pay at the shop. Stock last changed {dateTime(p.updatedAt)}.
            </p>
          </div>

          {p.description && (
            <div className="mt-8">
              <h2 className="text-3xl">Description</h2>
              <p className="mt-2 max-w-[65ch] whitespace-pre-line text-lg text-muted">{p.description}</p>
            </div>
          )}
        </div>
      </section>

      {(p.specs.length > 0 || p.compat.length > 0) && (
        <section className="wrap grid gap-10 pb-12 lg:grid-cols-2">
          {p.specs.length > 0 && (
            <div>
              <h2 className="text-3xl">Specifications</h2>
              <dl className="mt-3 border-t-2 border-ink">
                {p.specs.map((s) => (
                  <div key={s.label} className="grid grid-cols-[minmax(8rem,40%)_1fr] gap-4 border-b border-rule py-2.5">
                    <dt className="text-muted">{s.label}</dt>
                    <dd className="font-medium">{s.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
          {p.compat.length > 0 && (
            <div>
              <h2 className="text-3xl">Fits these vehicles</h2>
              <table className="mt-3 w-full border-t-2 border-ink text-left">
                <thead className="text-sm text-muted">
                  <tr className="border-b border-rule"><th className="py-2 font-medium">Vehicle</th><th className="py-2 font-medium">Years</th><th className="py-2 font-medium">Notes</th></tr>
                </thead>
                <tbody>
                  {p.compat.map((c, i) => (
                    <tr key={i} className="border-b border-rule align-top">
                      <td className="py-2.5 pr-3 font-medium">{[c.make, c.model].filter(Boolean).join(" ")}<span className="block text-sm font-normal text-muted">{VEHICLE_LABEL[c.type]}</span></td>
                      <td className="py-2.5 pr-3">{c.yearFrom || c.yearTo ? `${c.yearFrom ?? "…"}–${c.yearTo ?? "…"}` : "All"}</td>
                      <td className="py-2.5 text-muted">{c.notes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-2 text-sm text-muted">Not sure it fits? Tell us your vehicle in the inquiry and we&rsquo;ll check.</p>
            </div>
          )}
        </section>
      )}

      {related.length > 0 && (
        <section className="border-t-[3px] border-ink bg-board" aria-labelledby="rel-h">
          <div className="wrap py-12 sm:py-16">
            <h2 id="rel-h" className="sign-h">More in {p.category}</h2>
            <div className="mt-6 grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-4">
              {related.map((r) => <ProductCard key={r.id} product={r} />)}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
