import Link from "next/link";
import { ProductArt } from "./ProductArt";

type Cat = { name: string; slug: string; description: string; count: number };

/** The shop's departments as a painted wall directory: one ruled row each. */
export function CategoryGrid({ categories }: { categories: Cat[] }) {
  if (!categories.length) return <p className="text-muted">Categories will appear here once products are added.</p>;
  return (
    <ul className="border-t-[3px] border-ink">
      {categories.map((c) => (
        <li key={c.slug} className="border-b-2 border-ink">
          <Link
            href={`/products?category=${c.slug}`}
            className="group grid grid-cols-[1fr_auto] items-center gap-x-5 gap-y-1 px-1 py-5 transition-colors duration-200 hover:bg-enamel hover:text-white sm:grid-cols-[5.5rem_1fr_auto] sm:px-3"
          >
            <ProductArt category={c.name} className="hidden h-14 w-auto text-enamel transition-colors group-hover:text-white sm:block" />
            <span>
              <span className="block font-display text-[2rem] font-extrabold uppercase leading-none sm:text-[2.6rem]">{c.name}</span>
              {c.description && <span className="mt-1 block text-muted transition-colors group-hover:text-white/85">{c.description}</span>}
            </span>
            <span className="text-right">
              <span className="block font-display text-3xl font-black leading-none">{c.count}</span>
              <span className="text-sm text-muted transition-colors group-hover:text-white/85">listed</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
