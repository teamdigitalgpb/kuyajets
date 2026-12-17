"use client";

import Link from "next/link";
import { IS_DEMO_DATA } from "@/data/products";
import { peso, stockStatus } from "@/lib/inventory";
import { directionsLink, site } from "@/lib/site";
import { useInventory } from "@/lib/useInventory";
import { StockBadge } from "./StockBadge";

/** Staggered "paint on" delay for the hero's one animated moment. */
const d = (s: number) => ({ "--d": `${s}s` }) as React.CSSProperties;

/** The counter price board: what's on the shelf right now. */
function PriceBoard() {
  const { products, source } = useInventory();
  const rows = products.filter((p) => p.featured).slice(0, 5);

  return (
    <div className="border-[3px] border-ink bg-board">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 bg-ink px-4 py-3 text-board sm:px-5">
        <h2 className="text-[1.9rem] font-black sm:text-4xl">On the shelf now</h2>
        <p className="text-sm text-board/75">Price and units in the shop</p>
      </div>
      <table className="w-full border-collapse text-left">
        <thead className="sr-only">
          <tr><th scope="col">Item</th><th scope="col">Price</th><th scope="col">Units in store</th><th scope="col">Status</th></tr>
        </thead>
        <tbody>
          {rows.map((p, i) => (
            <tr key={p.id} className="paint border-b-2 border-rule last:border-b-0" style={d(0.7 + i * 0.09)}>
              <th scope="row" className="w-full py-3 pl-4 pr-2 align-top font-normal sm:pl-5">
                <span className="block font-semibold leading-snug">{p.name}</span>
                <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
                  {p.brand}
                  <span className="sm:hidden"><StockBadge status={stockStatus(p)} /></span>
                </span>
              </th>
              <td className="hidden px-2 py-3 align-top sm:table-cell"><StockBadge status={stockStatus(p)} /></td>
              <td className="px-2 py-3 text-right align-top font-semibold whitespace-nowrap">{peso(p.price)}</td>
              <td className="py-3 pl-2 pr-4 text-right align-top sm:pr-5">
                <span className="font-display text-[2.1rem] font-black leading-none">{p.quantity}</span>
                <span className="block text-xs text-muted">{p.quantity === 1 ? "unit" : "units"}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t-[3px] border-ink px-4 py-3 sm:px-5">
        {source === "file" && IS_DEMO_DATA ? <p className="text-sm text-muted">Demo data, not real stock counts</p> : <span />}
        <Link href="/products/" className="font-semibold text-enamel underline hover:text-enamel-deep">
          See all {products.length} products
        </Link>
      </div>
    </div>
  );
}

export function Hero() {
  return (
    <section className="bg-whitewash" aria-labelledby="hero-h">
      <div className="wrap pb-14 pt-6 sm:pb-20 sm:pt-10">
        {/* The shop sign: a framed board with a painted inner rule. */}
        <div className="border-[3px] border-ink bg-board p-1.5">
          <div className="grid border-2 border-ink lg:grid-cols-[1fr_17rem]">
            <div className="p-5 sm:p-8 lg:p-10">
              <h1 id="hero-h" className="paint text-[3.1rem] font-black leading-[0.88] sm:text-[4.6rem] lg:text-[6rem]" style={d(0)}>
                <span className="text-enamel">Tires, parts and repairs</span> for your motorcycle and car.
              </h1>
              <p className="mt-6 max-w-[38rem] text-lg text-muted">
                Check the price and how many are on the shelf before you ride over. Then visit us in Bantigue &amp; Ticad, {site.address.town}, and we&rsquo;ll fit it for you.
              </p>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <Link href="/products/" className="btn-jet">Check prices &amp; stock</Link>
                <a href={directionsLink} target="_blank" rel="noopener noreferrer" className="btn-ghost">Get directions to the shop</a>
              </div>
              <p className="mt-5 text-muted">
                Questions? Call <a href={`tel:${site.phoneIntl}`} className="font-semibold text-ink underline">{site.phone}</a>
              </p>
            </div>
            {/* Painted services list, the way the shop's own signboard reads. */}
            <ul aria-label="Services" className="grid grid-cols-2 border-t-2 border-ink bg-ink text-board sm:grid-cols-3 lg:grid-cols-1 lg:border-l-2 lg:border-t-0">
              {site.services.map((s, i) => (
                <li
                  key={s}
                  className="paint flex min-h-14 items-center border-board/20 px-4 font-display text-xl font-extrabold uppercase leading-none tracking-[0.03em] [&:not(:last-child)]:border-b lg:px-6 lg:text-2xl"
                  style={d(0.35 + i * 0.07)}
                >
                  {s}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-8 sm:mt-10">
          <PriceBoard />
        </div>
      </div>
    </section>
  );
}
