"use client";

import { motion } from "framer-motion";
import Image from "next/image";
import { categoryName, peso, stockStatus, type Product } from "@/lib/inventory";
import { ProductArt } from "./ProductArt";
import { StockBadge } from "./StockBadge";

/** A shelf price tag: ink-framed card, the price set large in the sign voice. */
export function ProductCard({ product: p }: { product: Product }) {
  const status = stockStatus(p);
  const dim = status === "out" || status === "unavailable";
  return (
    <motion.article
      layout="position"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="group flex h-full flex-col border-2 border-ink bg-board transition-colors duration-200 hover:border-enamel"
      aria-labelledby={`p-${p.id}`}
    >
      <div className={`relative aspect-[4/3] overflow-hidden border-b-2 border-ink bg-whitewash ${dim ? "grayscale" : ""}`}>
        {p.image ? (
          <Image src={p.image} alt={p.name} fill sizes="(max-width:640px) 100vw, (max-width:1024px) 50vw, 25vw" className="object-cover" />
        ) : (
          <div className="absolute inset-0 grid place-items-center text-enamel/70">
            <ProductArt category={p.category} className="h-2/3 w-2/3" />
            <span className="absolute bottom-2 left-3 text-xs text-muted">Photo coming soon</span>
          </div>
        )}
        <span className="absolute left-0 top-3 bg-ink px-2 py-0.5 text-xs font-semibold tracking-[0.04em] text-board">{p.id}</span>
      </div>

      <div className="flex flex-1 flex-col gap-2 p-4">
        <p className="text-sm text-muted">
          <span className="font-bold text-enamel">{p.brand}</span> <span aria-hidden="true">/</span> {categoryName(p.category)}
        </p>
        <h3 id={`p-${p.id}`} className="font-sans text-lg font-semibold normal-case leading-snug tracking-normal text-ink">{p.name}</h3>
        <p className="line-clamp-2 text-[0.9375rem] text-muted">{p.description}</p>

        <div className="mt-auto flex items-end justify-between gap-3 border-t-2 border-dashed border-rule pt-3">
          <div>
            <p className={`font-display text-[2.1rem] font-black leading-none ${dim ? "text-muted" : "text-ink"}`}>{peso(p.price)}</p>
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
