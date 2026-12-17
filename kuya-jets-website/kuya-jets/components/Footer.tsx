import Link from "next/link";
import { addressLine, directionsLink, site } from "@/lib/site";
import { Logo } from "./Logo";

export function Footer() {
  return (
    <footer className="border-t-4 border-jet bg-asphalt text-white/80">
      <div className="wrap grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Logo size={52} />
          <p className="mt-4 max-w-xs text-[0.95rem]">{site.tagline}</p>
        </div>
        <div>
          <h2 className="text-2xl font-extrabold text-white">Pages</h2>
          <ul className="mt-3 space-y-1">
            {[["/products/", "Products & stock"], ["/about/", "About the shop"], ["/contact/", "Visit & contact"]].map(([h, l]) => (
              <li key={h}><Link href={h} className="inline-flex min-h-11 items-center hover:text-jet">{l}</Link></li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="text-2xl font-extrabold text-white">Find us</h2>
          <address className="mt-3 not-italic">{addressLine}</address>
          <a href={directionsLink} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center text-jet underline">Get directions</a>
        </div>
        <div>
          <h2 className="text-2xl font-extrabold text-white">Talk to us</h2>
          <a href={`tel:${site.phoneIntl}`} className="mt-3 inline-flex min-h-11 items-center font-semibold text-white hover:text-jet">{site.phone}</a>
          <br />
          <a href={site.facebook} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center hover:text-jet">Message us on Facebook</a>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="wrap flex flex-col gap-1 py-5 text-sm text-white/60 sm:flex-row sm:justify-between">
          <p>© {new Date().getFullYear()} {site.name}, {site.address.town}, {site.address.province}</p>
          <p>We don&rsquo;t sell online. Prices and stock are for in-store purchase.</p>
        </div>
      </div>
    </footer>
  );
}
