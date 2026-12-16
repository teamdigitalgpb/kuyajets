"use client";

import Link from "next/link";
import { CATEGORIES } from "@/lib/inventory";
import { useInventory } from "@/lib/useInventory";
import { ProductArt } from "./ProductArt";
import { Reveal } from "./Reveal";

export function CategoryGrid() {
  const { products } = useInventory();
  return (
    <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-5">
      {CATEGORIES.map((c, i) => {
        const n = products.filter((p) => p.category === c.id).length;
        return (
          <Reveal key={c.id} delay={i * 0.05}>
            <Link
              href={`/products/?category=${c.id}`}
              className="group flex h-full flex-col rounded-lg border border-steel bg-white p-4 transition-[border-color,box-shadow] duration-300 hover:border-jet hover:shadow-[0_14px_30px_-20px_rgba(6,112,179,.7)]"
            >
              <div className="grid aspect-[4/3] place-items-center rounded-md bg-concrete text-jet-deep">
                <ProductArt category={c.id} className="h-4/5 w-4/5 transition-transform duration-500 group-hover:scale-110" />
              </div>
              <h3 className="mt-4 text-2xl font-semibold">{c.name}</h3>
              <p className="mt-1 text-[0.95rem] text-muted">{c.blurb}</p>
              <p className="mt-auto pt-3 text-sm font-semibold text-jet-deep">{n} listed</p>
            </Link>
          </Reveal>
        );
      })}
    </div>
  );
}
