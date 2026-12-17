import Link from "next/link";
import { normalizePhone } from "@/lib/phone";
import { addressLine, directionsLink, type StoreInfo } from "@/lib/store-defaults";
import { Hours } from "./Hours";

export function VisitBand({ store }: { store: StoreInfo }) {
  const phone = store.phones[0];
  const tel = phone ? normalizePhone(phone) ?? phone : "";
  return (
    <section className="bg-enamel text-white" aria-labelledby="visit-h">
      <div className="wrap grid gap-10 py-16 sm:py-24 lg:grid-cols-[1.2fr_1fr] lg:items-center">
        <div>
          <h2 id="visit-h" className="sign-h text-[3rem] sm:text-7xl">Come by the shop.</h2>
          <p className="mt-5 max-w-lg text-lg text-white/90">
            Bring your bike or car and we&rsquo;ll check the size, fit the tire and look at what needs fixing. Send an inquiry or call first if you want us to set an item aside.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <a href={directionsLink(store)} target="_blank" rel="noopener noreferrer" className="btn border-white bg-white text-enamel-deep hover:border-sun hover:bg-sun hover:text-ink">Get directions</a>
            {phone && <a href={`tel:${tel}`} className="btn-ghost-dark">Call {phone}</a>}
            <Link href="/inquire" className="btn-ghost-dark">Send an inquiry</Link>
          </div>
        </div>
        <dl className="border-[3px] border-ink bg-board p-1.5 text-ink">
          <div className="divide-y-2 divide-rule border-2 border-ink">
            <div className="p-5"><dt className="text-sm font-semibold uppercase tracking-[0.06em] text-muted">Address</dt><dd className="mt-1 text-lg font-medium">{addressLine(store)}</dd></div>
            <div className="p-5"><dt className="text-sm font-semibold uppercase tracking-[0.06em] text-muted">Phone</dt><dd className="mt-1 text-lg font-medium">{store.phones.map((p) => <a key={p} href={`tel:${normalizePhone(p) ?? p}`} className="mr-4 underline hover:text-enamel">{p}</a>)}</dd></div>
            <div className="p-5"><dt className="text-sm font-semibold uppercase tracking-[0.06em] text-muted">Hours</dt><dd className="mt-1"><Hours store={store} /></dd></div>
          </div>
        </dl>
      </div>
    </section>
  );
}
