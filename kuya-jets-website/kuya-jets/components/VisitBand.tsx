import { addressLine, directionsLink, site } from "@/lib/site";
import { Chevrons } from "./Chevrons";
import { Hours } from "./Hours";

export function VisitBand() {
  return (
    <section className="relative isolate overflow-hidden bg-jet-deep text-white" aria-labelledby="visit-h">
      <Chevrons className="pointer-events-none absolute -right-[20%] top-1/2 -z-10 h-[160%] w-[90%] -translate-y-1/2 text-white/10" />
      <div className="wrap grid gap-10 py-16 lg:grid-cols-[1.2fr_1fr] lg:items-center">
        <div>
          <h2 id="visit-h" className="text-[2.4rem] font-bold sm:text-5xl">Come by the shop.</h2>
          <p className="mt-4 max-w-lg text-lg text-white/85">
            Bring your bike or car and we&rsquo;ll check the size, fit the tire and look at what needs fixing. Call first if you want us to set an item aside.
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <a href={directionsLink} target="_blank" rel="noopener noreferrer" className="btn bg-white text-jet-deep hover:bg-chevron">Get directions</a>
            <a href={`tel:${site.phoneIntl}`} className="btn-ghost-dark">Call {site.phone}</a>
          </div>
        </div>
        <dl className="grid gap-5 rounded-xl bg-asphalt/35 p-6 backdrop-blur-sm">
          <div><dt className="text-sm text-white/65">Address</dt><dd className="text-lg font-medium">{addressLine}</dd></div>
          <div><dt className="text-sm text-white/65">Phone</dt><dd className="text-lg font-medium"><a href={`tel:${site.phoneIntl}`} className="hover:underline">{site.phone}</a></dd></div>
          <div><dt className="text-sm text-white/65">Hours</dt><dd><Hours tone="dark" /></dd></div>
        </dl>
      </div>
    </section>
  );
}
