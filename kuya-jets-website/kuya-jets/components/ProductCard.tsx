"use client";

import { motion } from "framer-motion";
import Image from "next/image";
import { categoryName, peso, stockStatus, type Product } from "@/lib/inventory";
import { ProductArt } from "./ProductArt";
import { StockBadge } from "./StockBadge";

export function ProductCard({ product: p }: { product: Product }) {
  const status = stockStatus(p);
  const dim = status === "out" || status === "unavailable";
  return (
    <motion.article
      layout="position"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      className="group flex h-full flex-col overflow-hidden rounded-lg border border-steel bg-white transition-[box-shadow,transform,border-color] duration-300 hover:-translate-y-1 hover:border-jet/40 hover:shadow-[0_18px_40px_-22px_rgba(21,24,28,.45)]"
      aria-labelledby={`p-${p.id}`}
    >
      <div className={`relative aspect-[4/3] overflow-hidden bg-asphalt ${dim ? "grayscale-[.6]" : ""}`}>
        {p.image ? (
          <Image src={p.image} alt={p.name} fill sizes="(max-width:640px) 100vw, (max-width:1024px) 50vw, 25vw" className="object-cover transition-transform duration-500 group-hover:scale-105" />
        ) : (
          <div className="absolute inset-0 grid place-items-center text-chevron/80 transition-transform duration-500 group-hover:scale-105">
            <ProductArt category={p.category} className="h-3/4 w-3/4" />
            <span className="absolute bottom-2 left-3 text-xs text-white/45">Photo coming soon</span>
          </div>
        )}
        <span className="absolute right-3 top-3 rounded bg-asphalt/80 px-2 py-0.5 text-xs text-white/75 backdrop-blur">{p.id}</span>
      </div>

      <div className="flex flex-1 flex-col gap-2 p-4">
        <p className="text-sm text-muted">
          <span className="font-semibold text-jet-deep">{p.brand}</span> <span aria-hidden="true">/</span> {categoryName(p.category)}
        </p>
        <h3 id={`p-${p.id}`} className="font-sans text-lg font-semibold leading-snug text-ink">{p.name}</h3>
        <p className="line-clamp-2 text-[0.9375rem] text-muted">{p.description}</p>

        <div className="mt-auto flex items-end justify-between gap-3 border-t border-steel pt-3">
          <div>
            <p className={`font-display text-[1.75rem] font-bold leading-none ${dim ? "text-muted" : "text-ink"}`}>{peso(p.price)}</p>
            <p className="mt-1 text-sm text-muted">
              {status === "unavailable" ? "Not carried right now" : (
                <><span className="font-semibold text-ink">{p.quantity}</span> {p.quantity === 1 ? "unit" : "units"} in store</>
              )}
            </p>
          </div>
          <StockBadge status={status} />
        </div>
      </div>
    </motion.article>
  );
}
