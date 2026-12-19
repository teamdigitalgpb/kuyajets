"use client";

import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { normalizePhone } from "@/lib/phone";
import { Logo } from "./Logo";

const NAV = [
  { href: "/", label: "Home" },
  { href: "/products", label: "Products & stock" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Visit & contact" },
];

export function Header({ phone }: { phone: string }) {
  const tel = normalizePhone(phone) ?? phone;
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", esc);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", esc);
      document.body.style.overflow = "";
    };
  }, [open]);

  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));

  return (
    <header className={`sticky top-0 z-50 border-b-4 bg-asphalt transition-[border-color] duration-300 ${scrolled ? "border-jet" : "border-asphalt"}`}>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2 focus:text-ink">
        Skip to content
      </a>
      <div className="wrap flex h-[4.25rem] items-center justify-between gap-4">
        <Logo size={44} />

        <nav aria-label="Main" className="hidden lg:block">
          <ul className="flex items-center gap-1">
            {NAV.map((n) => (
              <li key={n.href}>
                <Link
                  href={n.href}
                  aria-current={active(n.href) ? "page" : undefined}
                  className="relative block px-3 py-2 font-display text-[1.15rem] font-bold uppercase tracking-[0.04em] text-white/75 transition-colors hover:text-white aria-[current=page]:text-white"
                >
                  {n.label}
                  {active(n.href) && (
                    <motion.span layoutId="nav-underline" className="absolute inset-x-3 -bottom-0.5 h-[3px] bg-jet" transition={{ type: "spring", stiffness: 420, damping: 34 }} />
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-2">
          {phone && <a href={`tel:${tel}`} className="btn hidden min-h-10 border-jet bg-jet px-4 text-sm text-ink hover:border-sky hover:bg-sky sm:inline-flex">
            Call {phone}
          </a>}
          <button
            type="button"
            className="grid size-12 place-items-center rounded-[3px] text-white hover:bg-white/10 lg:hidden"
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((o) => !o)}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.svg
                key={open ? "x" : "bars"}
                width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" strokeWidth="2" strokeLinecap="round"
                initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }} transition={{ duration: 0.18 }}
              >
                {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
              </motion.svg>
            </AnimatePresence>
          </button>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-menu"
            key="menu"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden border-t border-white/10 bg-asphalt lg:hidden"
          >
            <nav aria-label="Mobile" className="wrap py-3">
              <ul>
                {NAV.map((n, i) => (
                  <motion.li key={n.href} initial={{ x: -12, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.04 * i + 0.05 }}>
                    <Link
                      href={n.href}
                      aria-current={active(n.href) ? "page" : undefined}
                      className="flex min-h-14 items-center border-b border-white/10 font-display text-2xl font-bold uppercase tracking-[0.03em] text-white/85 aria-[current=page]:text-jet"
                    >
                      {n.label}
                    </Link>
                  </motion.li>
                ))}
              </ul>
              {phone && <a href={`tel:${tel}`} className="btn mt-4 w-full border-jet bg-jet text-ink">Call {phone}</a>}
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
