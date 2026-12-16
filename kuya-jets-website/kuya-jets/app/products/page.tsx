import type { Metadata } from "next";
import { Suspense } from "react";
import { Catalog } from "@/components/Catalog";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Products & stock",
  description: "Motorcycle tires, car tires, parts, accessories and tire care at Kuya Jet's in Bantayan, Cebu, with prices and in-store stock counts.",
};

export default function ProductsPage() {
  return (
    <>
      <section className="bg-asphalt text-white">
        <div className="wrap py-12 sm:py-16">
          <h1 className="text-[2.6rem] font-bold sm:text-6xl">Products &amp; stock</h1>
          <p className="mt-3 max-w-2xl text-lg text-white/75">
            Prices and quantities are for the shop in {site.address.town}. Stock changes through the day, so call{" "}
            <a href={`tel:${site.phoneIntl}`} className="font-semibold text-white underline underline-offset-4">{site.phone}</a> if you need us to hold something.
          </p>
        </div>
      </section>
      <section className="wrap py-8 sm:py-10">
        <Suspense fallback={<p className="py-10 text-muted">Loading products…</p>}>
          <Catalog />
        </Suspense>
      </section>
    </>
  );
}
