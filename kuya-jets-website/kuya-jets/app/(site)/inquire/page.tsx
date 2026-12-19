import type { Metadata } from "next";
import { ContactOptions } from "@/components/site/ContactOptions";
import { Hours } from "@/components/site/Hours";
import { InquiryForm } from "@/components/site/InquiryForm";
import { PageHead } from "@/components/site/PageHead";
import { productForInquiry } from "@/lib/server/catalog";
import { getStore } from "@/lib/server/settings";

export const metadata: Metadata = {
  title: "Send an inquiry",
  description: "Ask Kuya Jet's about a part, tire, price or stock. We reply by phone, text or email during store hours.",
  robots: { index: false, follow: true },
};

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function InquirePage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const pid = Number(Array.isArray(sp.product) ? sp.product[0] : sp.product);
  const msg = typeof sp.message === "string" ? sp.message.slice(0, 300) : "";
  const [product, store] = await Promise.all([Number.isInteger(pid) && pid > 0 ? productForInquiry(pid) : null, getStore()]);

  return (
    <>
      <PageHead title={product ? "Ask about this item" : "Send an inquiry"}>
        <p>Tell us what you need and how to reach you. A person at the shop will get back to you. You can also call or message us directly.</p>
      </PageHead>
      <section className="wrap grid gap-10 py-10 sm:py-14 lg:grid-cols-[1.4fr_1fr]">
        <div className="max-w-2xl">
          <InquiryForm product={product} initialMessage={msg} />
        </div>
        <aside className="space-y-6">
          <div className="border-2 border-ink bg-board p-6">
            <h2 className="text-3xl">Prefer to talk?</h2>
            <div className="mt-4"><ContactOptions store={store} message={product ? `Hi, I'm asking about ${product.name} (SKU ${product.sku}).` : undefined} /></div>
          </div>
          <div className="border-2 border-ink bg-board p-6">
            <h2 className="text-3xl">Store hours</h2>
            <div className="mt-2"><Hours store={store} /></div>
          </div>
        </aside>
      </section>
    </>
  );
}
