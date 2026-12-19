import type { Metadata } from "next";
import Link from "next/link";
import { CatalogFilters } from "@/components/site/CatalogFilters";
import { PageHead } from "@/components/site/PageHead";
import { Pagination } from "@/components/site/Pagination";
import { ProductCard } from "@/components/site/ProductCard";
import { publicBrands, publicCategories, searchCatalog, type CatalogQuery } from "@/lib/server/catalog";
import { getStore } from "@/lib/server/settings";
import { normalizePhone } from "@/lib/phone";

type SP = Promise<Record<string, string | string[] | undefined>>;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.slice(0, 100) ?? "";
const numOrUndef = (v: string) => (v && Number.isFinite(Number(v)) && Number(v) >= 0 ? Number(v) : undefined);
const SORTS = ["relevance", "name", "price-asc", "price-desc", "newest"] as const;

function parse(sp: Awaited<SP>): { query: CatalogQuery; params: Record<string, string> } {
  const params: Record<string, string> = {};
  for (const k of ["q", "category", "brand", "availability", "min", "max", "sort"]) {
    const v = one(sp[k]).trim();
    if (v) params[k] = v;
  }
  const sort = SORTS.find((s) => s === params.sort) ?? "relevance";
  return {
    params,
    query: {
      q: params.q,
      category: params.category,
      brand: params.brand,
      availability: params.availability === "in" ? "in" : "all",
      min: numOrUndef(params.min ?? ""),
      max: numOrUndef(params.max ?? ""),
      sort,
      page: Number(one(sp.page)) || 1,
    },
  };
}

export async function generateMetadata({ searchParams }: { searchParams: SP }): Promise<Metadata> {
  const sp = await searchParams;
  const cat = one(sp.category);
  const cats = cat ? await publicCategories() : [];
  const c = cats.find((x) => x.slug === cat);
  const s = await getStore();
  return {
    title: c ? `${c.name} — prices & stock` : "Products & stock",
    description: c
      ? `${c.name} at ${s.name}, ${s.town}, ${s.province}: prices and how many are in the shop right now.`
      : `Motorcycle and car parts, tires, oils, batteries and accessories at ${s.name} in ${s.town}, ${s.province}, with prices and live in-store stock.`,
    alternates: { canonical: c ? `/products?category=${c.slug}` : "/products" },
    // Search-result and filter combinations shouldn't be indexed as separate pages.
    robots: Object.keys(sp).some((k) => k !== "category") ? { index: false, follow: true } : undefined,
  };
}

export default async function ProductsPage({ searchParams }: { searchParams: SP }) {
  const { query, params } = parse(await searchParams);
  const [result, categories, brands, store] = await Promise.all([searchCatalog(query), publicCategories(), publicBrands(), getStore()]);
  const phone = store.phones[0];
  const activeCat = categories.find((c) => c.slug === query.category);

  return (
    <>
      <PageHead title={activeCat ? activeCat.name : "Products & stock"}>
        <p>
          Prices and quantities are for the shop in {store.town}, updated as items are sold.
          {phone && (
            <> Call <a href={`tel:${normalizePhone(phone) ?? phone}`} className="font-semibold text-ink underline">{phone}</a> or send an inquiry if you need us to hold something.</>
          )}
        </p>
      </PageHead>
      <section className="wrap py-8 sm:py-10">
        <CatalogFilters
          categories={categories.map((c) => ({ slug: c.slug, name: c.name, count: c.count }))}
          brands={brands.map((b) => ({ slug: b.slug, name: b.name, count: b.count }))}
        />

        <p className="mt-5 text-[0.95rem] text-muted" aria-live="polite">
          {result.total} {result.total === 1 ? "product" : "products"}
          {result.pages > 1 && ` · page ${result.page} of ${result.pages}`}
        </p>

        <div id="catalog-results" className="transition-opacity duration-200 data-[pending]:opacity-50">
          {result.products.length ? (
            <div className="mt-3 grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {result.products.map((p, i) => <ProductCard key={p.id} product={p} priority={i < 4} />)}
            </div>
          ) : (
            <div className="mt-3 border-2 border-dashed border-ink bg-board px-6 py-14 text-center">
              <h2 className="text-4xl">No products match</h2>
              <p className="mx-auto mt-2 max-w-md text-muted">
                Try a shorter search, a different spelling, or clear the filters. Not every item is listed online yet, so ask us: we may have it at the shop.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                <Link href="/products" className="btn-ghost">Clear filters</Link>
                <Link href={`/inquire${params.q ? `?message=${encodeURIComponent(`Do you have: ${params.q}?`)}` : ""}`} className="btn-jet">Ask if we have it</Link>
              </div>
            </div>
          )}
        </div>

        <Pagination page={result.page} pages={result.pages} params={params} basePath="/products" />
      </section>
    </>
  );
}
