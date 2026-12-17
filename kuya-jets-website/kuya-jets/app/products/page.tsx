import type { Metadata } from "next";
import { Suspense } from "react";
import { Catalog } from "@/components/Catalog";
import { PageHead } from "@/components/PageHead";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Products & stock",
  description: "Motorcycle tires, car tires, parts, accessories and tire care at Kuya Jet's in Bantayan, Cebu, with prices and in-store stock counts.",
};

export default function ProductsPage() {
  return (
    <>
      <PageHead title="Products & stock">
        <p>
          Prices and quantities are for the shop in {site.address.town}. Stock changes through the day, so call{" "}
          <a href={`tel:${site.phoneIntl}`} className="font-semibold text-ink underline">{site.phone}</a> if you need us to hold something.
        </p>
      </PageHead>
      <section className="wrap py-8 sm:py-10">
        <Suspense fallback={<p className="py-10 text-muted">Loading products…</p>}>
          <Catalog />
        </Suspense>
      </section>
    </>
  );
}
