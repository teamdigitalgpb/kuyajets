"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

type Opt = { slug: string; name: string; count: number };

/**
 * Search and filters for the catalog. It is a plain GET form, so it works
 * without JavaScript; with JavaScript it updates the results as you type or
 * pick, and dims the grid while the server responds.
 */
export function CatalogFilters({ categories, brands }: { categories: Opt[]; brands: Opt[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const [q, setQ] = useState(params.get("q") ?? "");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => setQ(params.get("q") ?? ""), [params]);
  useEffect(() => {
    document.getElementById("catalog-results")?.toggleAttribute("data-pending", pending);
  }, [pending]);

  const apply = () => {
    const fd = new FormData(formRef.current!);
    const sp = new URLSearchParams();
    for (const [k, v] of fd.entries()) if (typeof v === "string" && v.trim() && !(k === "sort" && v === "relevance")) sp.set(k, v.trim());
    start(() => router.replace(`${pathname}${sp.size ? `?${sp}` : ""}`, { scroll: false }));
  };
  const applySoon = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(apply, 350);
  };

  const v = (k: string) => params.get(k) ?? "";
  const filtersOn = ["q", "category", "brand", "availability", "min", "max"].some((k) => params.get(k));

  return (
    <form
      ref={formRef}
      role="search"
      action={pathname}
      onSubmit={(e) => {
        e.preventDefault();
        apply();
      }}
      className="grid grid-cols-2 gap-3 border-y-[3px] border-ink py-4 md:grid-cols-4 xl:grid-cols-[2.2fr_1.2fr_1.2fr_1fr_0.7fr_0.7fr_1fr]"
    >
      <label className="relative col-span-2 md:col-span-4 xl:col-span-1">
        <span className="sr-only">Search by name, SKU, brand or vehicle model</span>
        <svg className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        <input
          type="search"
          name="q"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            applySoon();
          }}
          placeholder="Name, SKU, brand or bike model"
          className="field pl-10"
          maxLength={100}
          enterKeyHint="search"
        />
      </label>
      <label className="col-span-2 md:col-span-2 xl:col-span-1">
        <span className="sr-only">Category</span>
        <select name="category" defaultValue={v("category")} key={`c${v("category")}`} onChange={apply} className="field">
          <option value="">All categories</option>
          {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name} ({c.count})</option>)}
        </select>
      </label>
      <label className="col-span-2 md:col-span-2 xl:col-span-1">
        <span className="sr-only">Brand</span>
        <select name="brand" defaultValue={v("brand")} key={`b${v("brand")}`} onChange={apply} className="field">
          <option value="">All brands</option>
          {brands.map((b) => <option key={b.slug} value={b.slug}>{b.name} ({b.count})</option>)}
        </select>
      </label>
      <label>
        <span className="sr-only">Availability</span>
        <select name="availability" defaultValue={v("availability")} key={`a${v("availability")}`} onChange={apply} className="field">
          <option value="">Any availability</option>
          <option value="in">In stock only</option>
        </select>
      </label>
      <label>
        <span className="sr-only">Minimum price in pesos</span>
        <input name="min" type="number" inputMode="numeric" min={0} step={1} placeholder="Min ₱" defaultValue={v("min")} key={`mi${v("min")}`} onChange={applySoon} className="field" />
      </label>
      <label>
        <span className="sr-only">Maximum price in pesos</span>
        <input name="max" type="number" inputMode="numeric" min={0} step={1} placeholder="Max ₱" defaultValue={v("max")} key={`ma${v("max")}`} onChange={applySoon} className="field" />
      </label>
      <label>
        <span className="sr-only">Sort</span>
        <select name="sort" defaultValue={v("sort") || "relevance"} key={`s${v("sort")}`} onChange={apply} className="field">
          <option value="relevance">Sort: best match</option>
          <option value="name">Name A–Z</option>
          <option value="price-asc">Price: low to high</option>
          <option value="price-desc">Price: high to low</option>
          <option value="newest">Newest first</option>
        </select>
      </label>
      <noscript><button className="btn-jet">Search</button></noscript>
      {filtersOn && (
        <button
          type="button"
          onClick={() => {
            setQ("");
            start(() => router.replace(pathname, { scroll: false }));
          }}
          className="col-span-2 justify-self-start px-1 text-[0.95rem] font-semibold text-enamel underline hover:text-enamel-deep md:col-span-4 xl:col-span-7"
        >
          Clear search and filters
        </button>
      )}
    </form>
  );
}
