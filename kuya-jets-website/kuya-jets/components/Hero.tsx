"use client";

import { animate, motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { IS_DEMO_DATA } from "@/data/products";
import { peso, stockStatus, STATUS_LABEL } from "@/lib/inventory";
import { directionsLink, site } from "@/lib/site";
import { useInventory } from "@/lib/useInventory";
import { Chevrons } from "./Chevrons";

const ease = [0.22, 1, 0.36, 1] as const;

function Count({ to, delay }: { to: number; delay: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (!ref.current) return;
    if (reduce) { ref.current.textContent = String(to); return; }
    const c = animate(0, to, { duration: 0.9, delay, ease, onUpdate: (v) => { if (ref.current) ref.current.textContent = String(Math.round(v)); } });
    return () => c.stop();
  }, [to, delay, reduce]);
  return <span ref={ref}>{to}</span>;
}

/** The shop counter board: what's on the shelf right now. */
function ShelfBoard() {
  const { products, source } = useInventory();
  const rows = products.filter((p) => p.featured).slice(0, 5);
  const max = Math.max(...rows.map((r) => r.quantity), 1);
  const bar = { in: "bg-jet", low: "bg-amber", out: "bg-signal", unavailable: "bg-white/30" } as const;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, delay: 0.25, ease }}
      className="relative rounded-xl border border-white/12 bg-asphalt-2/90 p-5 shadow-[0_30px_60px_-30px_rgba(0,0,0,.8)] sm:p-6"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-2xl font-semibold text-white">On the shelf now</h2>
        <span className="text-sm text-white/50">units in store</span>
      </div>
      <ul className="mt-4 divide-y divide-white/10">
        {rows.map((p, i) => {
          const s = stockStatus(p);
          return (
            <li key={p.id} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 py-3">
              <div className="min-w-0">
                <p className="truncate font-medium text-white">{p.name}</p>
                <p className="text-sm text-white/55">{p.brand}, {peso(p.price)}</p>
              </div>
              <p className="text-right font-display text-3xl font-bold leading-none text-white tabular-nums">
                <Count to={p.quantity} delay={0.45 + i * 0.08} />
              </p>
              <div className="col-span-2 flex items-center gap-3">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                  <motion.div
                    className={`h-full rounded-full ${bar[s]}`}
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.max((p.quantity / max) * 100, p.quantity ? 6 : 0)}%` }}
                    transition={{ duration: 0.9, delay: 0.45 + i * 0.08, ease }}
                  />
                </div>
                <span className="w-24 text-right text-xs text-white/60">{STATUS_LABEL[s]}</span>
              </div>
            </li>
          );
        })}
      </ul>
      <Link href="/products/" className="mt-4 flex min-h-11 items-center justify-center rounded-md bg-white/8 font-semibold text-chevron transition-colors hover:bg-white/14">
        See all {products.length} products
      </Link>
      {source === "file" && IS_DEMO_DATA && <p className="mt-3 text-center text-xs text-white/45">Demo data, not real stock counts</p>}
    </motion.div>
  );
}

export function Hero() {
  return (
    <section className="relative isolate overflow-hidden bg-asphalt text-white">
      <Chevrons className="pointer-events-none absolute -left-[10%] top-1/2 -z-10 h-[140%] w-[120%] -translate-y-1/2 text-chevron/[.12]" />
      <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60%_60%_at_80%_40%,rgba(10,156,245,.16),transparent_70%)]" />
      <div className="wrap grid items-center gap-10 py-14 sm:py-20 lg:grid-cols-[1.1fr_1fr] lg:gap-14 lg:py-24">
        <div>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5 }} className="text-[0.95rem] font-medium text-chevron">
            Motorsports shop in {site.address.town}, {site.address.province}
          </motion.p>
          <motion.h1
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.05, ease }}
            className="mt-3 text-[2.6rem] font-bold leading-[1] sm:text-[3.4rem] lg:text-[4rem]"
          >
            Tires, parts and repairs for your motorcycle and car.
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.15, ease }} className="mt-5 max-w-[34rem] text-lg text-white/75">
            Check the price and how many are on the shelf before you ride over. Then visit us in Bantigue &amp; Ticad and we&rsquo;ll fit it for you.
          </motion.p>
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.25, ease }} className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link href="/products/" className="btn-jet">Check prices &amp; stock</Link>
            <a href={directionsLink} target="_blank" rel="noopener noreferrer" className="btn-ghost-dark">Get directions to the shop</a>
          </motion.div>
          <p className="mt-6 text-[0.95rem] text-white/60">
            Questions? Call <a href={`tel:${site.phoneIntl}`} className="font-semibold text-white underline-offset-4 hover:underline">{site.phone}</a>
          </p>
        </div>
        <ShelfBoard />
      </div>
    </section>
  );
}
