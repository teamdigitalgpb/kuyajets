import Image from "next/image";
import Link from "next/link";
import { peso } from "@/lib/format";
import type { PublicProduct } from "@/lib/server/catalog";
import { ProductArt } from "./ProductArt";
import { StockBadge } from "./StockBadge";

/** A shelf price tag: ink-framed card, the price set large in the sign voice. */
export function ProductCard({ product: p, priority = false }: { product: PublicProduct; priority?: boolean }) {
  const dim = p.status === "out" || p.status === "unavailable";
  const href = `/products/${p.slug}`;
  return (
    <article
      className="group relative flex h-full flex-col border-2 border-ink bg-board transition-[border-color,transform] duration-200 focus-within:border-enamel hover:-translate-y-0.5 hover:border-enamel motion-reduce:hover:translate-y-0"
      aria-labelledby={`p-${p.id}`}
    >
      <div className={`relative aspect-[4/3] overflow-hidden border-b-2 border-ink bg-whitewash ${dim ? "grayscale" : ""}`}>
        {p.image ? (
          <Image
            src={p.image}
            alt={p.name}
            fill
            sizes="(max-width:480px) 100vw, (max-width:1024px) 50vw, 25vw"
            className="object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:group-hover:scale-100"
            priority={priority}
          />
        ) : (
          <div className="absolute inset-0 grid place-items-center text-enamel/70">
            <ProductArt category={p.category} className="h-2/3 w-2/3" />
            <span className="absolute bottom-2 left-3 text-xs text-muted">Photo coming soon</span>
          </div>
        )}
        <span className="absolute left-0 top-3 bg-ink px-2 py-0.5 text-xs font-semibold tracking-[0.04em] text-board">{p.sku}</span>
      </div>

      <div className="flex flex-1 flex-col gap-2 p-4">
        <p className="text-sm text-muted">
          {p.brand && <><span className="font-bold text-enamel">{p.brand}</span> <span aria-hidden="true">/</span> </>}
          {p.category}
        </p>
        <h3 id={`p-${p.id}`} className="font-sans text-lg font-semibold normal-case leading-snug tracking-normal text-ink">
          {/* The title link covers the whole card (see ::after), so the card is one big tap target. */}
          <Link href={href} className="after:absolute after:inset-0 after:content-[''] focus:outline-none">
            {p.name}
          </Link>
        </h3>

        <div className="mt-auto flex items-end justify-between gap-3 border-t-2 border-dashed border-rule pt-3">
          <div>
            <p className={`font-display text-[2.1rem] font-black leading-none ${dim ? "text-muted" : "text-ink"}`}>{peso(p.price)}</p>
            <p className="mt-1 text-sm text-muted">
              {p.available > 0 ? (
                <><span className="font-semibold text-ink">{p.available}</span> {p.available === 1 ? "unit" : "units"} in store</>
              ) : (
                "None on the shelf now"
              )}
            </p>
          </div>
          <StockBadge status={p.status} />
        </div>
        <div className="relative z-10 grid grid-cols-2 gap-2 pt-1">
          <Link href={href} className="btn-ghost min-h-11 px-2 text-[0.9375rem]">View details</Link>
          <Link href={`/inquire?product=${p.id}`} className="btn-jet min-h-11 px-2 text-[0.9375rem]">Inquire now</Link>
        </div>
      </div>
    </article>
  );
}
