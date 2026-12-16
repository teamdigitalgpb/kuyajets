import type { MetadataRoute } from "next";
import { site } from "@/lib/site";
export const dynamic = "force-static";
export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/products/", "/about/", "/contact/"].map((p) => ({ url: `${site.url}${p}`, changeFrequency: "weekly", priority: p ? 0.8 : 1 }));
}
