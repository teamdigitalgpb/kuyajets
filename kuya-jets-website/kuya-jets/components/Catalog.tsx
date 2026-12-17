"use client";

import { AnimatePresence } from "framer-motion";
import { useRouter, useSearchParams } from "next/navigation";
import { useDeferredValue, useMemo, useState } from "react";
import { IS_DEMO_DATA } from "@/data/products";
import { CATEGORIES, stockStatus, type Product } from "@/lib/inventory";
import { site } from "@/lib/site";
import { useInventory } from "@/lib/useInventory";
import { DemoNotice } from "./DemoNotice";
import { ProductCard } from "./ProductCard";

type Sort = "name" | "price-asc" | "price-desc" | "stock";
type Avail = "all" | "in" | "out";

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

export function Catalog() {
  const inv = useInventory();
  const params = useSearchParams();
  const router = useRouter();

  const [q, setQ] = useState(params.get("q") ?? "");
  const [cat, setCat] = useState(params.get("category") ?? "all");
  const [brand, setBrand] = useState("all");
  const [sort, setSort] = useState<Sort>("name");
  const [avail, setAvail] = useState<Avail>("all");
  const dq = useDeferredValue(q);

  const brands = useMemo(() => [...new Set(inv.products.map((p) => p.brand))].sort((a, b) => a.localeCompare(b)), [inv.products]);
  const counts = useMemo(() => {
    const c: Record<string, number> = { all: inv.products.length };
    for (const p of inv.products) c[p.category] = (c[p.category] ?? 0) + 1;
    return c;
  }, [inv.products]);

  const list = useMemo(() => {
    const terms = norm(dq).split(/\s+/).filter(Boolean);
    const out = inv.products.filter((p) => {
      if (cat !== "all" && p.category !== cat) return false;
      if (brand !== "all" && p.brand !== brand) return false;
      const s = stockStatus(p);
      if (avail === "in" && !(s === "in" || s === "low")) return false;
      if (avail === "out" && !(s === "out" || s === "unavailable")) return false;
      if (terms.length) {
        const hay = norm(`${p.name} ${p.brand} ${p.id} ${p.description}`);
        if (!terms.every((t) => hay.includes(t))) return false;
      }
      return true;
    });
    const by: Record<Sort, (a: Product, b: Product) => number> = {
      name: (a, b) => a.name.localeCompare(b.name),
      "price-asc": (a, b) => a.price - b.price,
      "price-desc": (a, b) => b.price - a.price,
      stock: (a, b) => b.quantity - a.quantity,
    };
    return out.sort(by[sort]);
  }, [inv.products, dq, cat, brand, avail, sort]);

  const pickCategory = (id: string) => {
    setCat(id);
    const sp = new URLSearchParams(params.toString());
    if (id === "all") sp.delete("category");
    else sp.set("category", id);
    router.replace(`?${sp.toString()}`, { scroll: false });
  };

  const filtersOn = q || cat !== "all" || brand !== "all" || avail !== "all";
  const reset = () => {
    setQ("");
    setBrand("all");
    setAvail("all");
    pickCategory("all");
  };

  return (
    <div>
      {inv.source === "file" && IS_DEMO_DATA && <DemoNotice className="mb-6" />}
      {inv.status === "error" && <p className="mb-6 border-2 border-signal bg-board px-3 py-2 text-sm text-signal">{inv.message}</p>}

      {/* Category tabs: scroll sideways on phones */}
      <div className="-mx-4 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0" role="group" aria-label="Category">
        <div className="flex w-max gap-2">
          {[{ id: "all", name: "All products" }, ...CATEGORIES].map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => pickCategory(c.id)}
              aria-pressed={cat === c.id}
              className="min-h-11 whitespace-nowrap rounded-[3px] border-2 border-ink bg-board px-4 font-display text-lg font-bold uppercase tracking-[0.03em] text-ink transition-colors hover:bg-whitewash aria-pressed:bg-ink aria-pressed:text-board"
            >
              {c.name} <span className="ml-1 font-sans text-sm font-semibold opacity-70">{counts[c.id] ?? 0}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Search + filters */}
      <form role="search" onSubmit={(e) => e.preventDefault()} className="mt-4 grid grid-cols-2 gap-3 border-y-[3px] border-ink py-4 lg:grid-cols-[2fr_1fr_1fr_1fr]">
        <label className="relative col-span-2 lg:col-span-1">
          <span className="sr-only">Search products</span>
          <svg className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, size or brand" className="field pl-10" />
        </label>
        <label>
          <span className="sr-only">Brand</span>
          <select value={brand} onChange={(e) => setBrand(e.target.value)} className="field">
            <option value="all">All brands</option>
            {brands.map((b) => <option key={b}>{b}</option>)}
          </select>
        </label>
        <label>
          <span className="sr-only">Availability</span>
          <select value={avail} onChange={(e) => setAvail(e.target.value as Avail)} className="field">
            <option value="all">Any availability</option>
            <option value="in">In stock only</option>
            <option value="out">Out of stock</option>
          </select>
        </label>
        <label className="col-span-2 lg:col-span-1">
          <span className="sr-only">Sort</span>
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="field">
            <option value="name">Sort: name A–Z</option>
            <option value="price-asc">Price: low to high</option>
            <option value="price-desc">Price: high to low</option>
            <option value="stock">Most in stock</option>
          </select>
        </label>
      </form>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
        <p className="text-[0.95rem] text-muted" aria-live="polite">
          {inv.status === "loading" ? "Checking live stock…" : `${list.length} ${list.length === 1 ? "product" : "products"}`}
        </p>
        {filtersOn && <button type="button" onClick={reset} className="min-h-11 px-2 text-[0.95rem] font-semibold text-enamel underline hover:text-enamel-deep">Clear filters</button>}
      </div>

      {list.length ? (
        <div className="mt-3 grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          <AnimatePresence mode="popLayout">
            {list.map((p) => <ProductCard key={p.id} product={p} />)}
          </AnimatePresence>
        </div>
      ) : (
        <div className="mt-3 border-2 border-dashed border-ink bg-board px-6 py-14 text-center">
          <h3 className="text-4xl">No products match</h3>
          <p className="mx-auto mt-2 max-w-md text-muted">
            Try a shorter search or clear the filters. Not every item is listed online, so it&rsquo;s worth calling the shop at{" "}
            <a href={`tel:${site.phoneIntl}`} className="font-semibold text-enamel underline">{site.phone}</a>.
          </p>
          <button type="button" onClick={reset} className="btn-ghost mt-5">Clear filters</button>
        </div>
      )}
    </div>
  );
}
