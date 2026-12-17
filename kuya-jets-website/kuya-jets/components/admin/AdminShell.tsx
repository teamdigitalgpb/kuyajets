"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { logout } from "@/app/admin/actions";

export type NavItem = { href: string; label: string; badge?: number };

/** Admin frame: fixed sidebar on wide screens, a slide-in drawer on phones. */
export function AdminShell({
  nav,
  user,
  unread,
  children,
  banner,
}: {
  nav: NavItem[];
  user: { name: string; role: string };
  unread: number;
  children: ReactNode;
  banner?: ReactNode;
}) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [open]);

  const active = (href: string) => (href === "/admin" ? path === "/admin" : path === href || path.startsWith(href + "/"));

  const sidebar = (
    <div className="flex h-full flex-col bg-asphalt text-white/80">
      <Link href="/admin" className="flex items-center gap-3 px-5 py-4">
        <Image src="/logo.png" alt="" width={36} height={36} className="rounded-[3px]" />
        <span className="font-display text-2xl font-black uppercase leading-none text-white">Kuya <span className="text-jet">Jet&rsquo;s</span></span>
      </Link>
      <nav aria-label="Admin" className="flex-1 overflow-y-auto px-3 pb-4">
        <ul className="space-y-0.5">
          {nav.map((n) => (
            <li key={n.href}>
              <Link
                href={n.href}
                aria-current={active(n.href) ? "page" : undefined}
                className="flex min-h-10 items-center justify-between rounded-[3px] px-3 text-[0.95rem] font-medium transition-colors hover:bg-white/10 hover:text-white aria-[current=page]:bg-jet aria-[current=page]:text-ink"
              >
                {n.label}
                {!!n.badge && <span className="rounded-full bg-sun px-2 text-xs font-bold text-ink">{n.badge}</span>}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="border-t border-white/10 px-5 py-4 text-sm">
        <p className="font-semibold text-white">{user.name}</p>
        <p className="text-white/60">{user.role}</p>
        <div className="mt-3 flex gap-3">
          <Link href="/" className="underline hover:text-white" target="_blank">View website</Link>
          <form action={logout}><button className="underline hover:text-white">Sign out</button></form>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15.5rem_1fr]">
      <a href="#admin-main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:bg-white focus:px-3 focus:py-2">Skip to content</a>
      <aside className="sticky top-0 hidden h-dvh lg:block">{sidebar}</aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b-2 border-ink/10 bg-board/95 px-3 backdrop-blur-sm sm:px-6">
          <button type="button" onClick={() => setOpen(true)} className="grid size-11 place-items-center rounded-[3px] hover:bg-whitewash lg:hidden" aria-label="Open menu" aria-expanded={open} aria-controls="admin-drawer">
            <svg width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
          </button>
          <p className="font-semibold lg:hidden">{nav.find((n) => active(n.href))?.label ?? "Admin"}</p>
          <div className="ml-auto flex items-center gap-2">
            <Link href="/admin/notifications" className="relative grid size-11 place-items-center rounded-[3px] hover:bg-whitewash" aria-label={`Notifications, ${unread} unread`}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></svg>
              {unread > 0 && <span className="absolute right-1 top-1 min-w-5 rounded-full bg-signal px-1 text-center text-xs font-bold leading-5 text-white">{unread > 99 ? "99+" : unread}</span>}
            </Link>
            <Link href="/admin/sales/new" className="abtn-primary hidden sm:inline-flex">Record sale</Link>
          </div>
        </header>

        {open && (
          <div id="admin-drawer" className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
            <button className="absolute inset-0 bg-ink/50" aria-label="Close menu" onClick={() => setOpen(false)} />
            <div className="absolute inset-y-0 left-0 w-72 max-w-[85vw] animate-[slide-in_.2s_ease-out] shadow-xl">{sidebar}</div>
          </div>
        )}

        {banner}
        <main id="admin-main" className="mx-auto w-full max-w-[1400px] px-3 py-6 sm:px-6 sm:py-8">{children}</main>
      </div>
    </div>
  );
}
