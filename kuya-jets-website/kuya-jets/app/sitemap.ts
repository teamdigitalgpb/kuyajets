import type { MetadataRoute } from "next";
import { sitemapEntries } from "@/lib/server/catalog";
import { getStore } from "@/lib/server/settings";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [{ prods, cats }, store] = await Promise.all([sitemapEntries(), getStore()]);
  const base = store.siteUrl.replace(/\/$/, "");
  return [
    ...["", "/products", "/about", "/contact", "/inquire", "/privacy"].map((p) => ({ url: `${base}${p}`, changeFrequency: "weekly" as const, priority: p ? 0.7 : 1 })),
    ...cats.map((c) => ({ url: `${base}/products?category=${c.slug}`, changeFrequency: "daily" as const, priority: 0.6 })),
    ...prods.map((p) => ({ url: `${base}/products/${p.slug}`, lastModified: p.updatedAt, changeFrequency: "daily" as const, priority: 0.8 })),
  ];
}
