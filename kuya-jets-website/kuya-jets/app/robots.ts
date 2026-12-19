import type { MetadataRoute } from "next";
import { getStore } from "@/lib/server/settings";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const store = await getStore();
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/inquire?"] }],
    sitemap: `${store.siteUrl.replace(/\/$/, "")}/sitemap.xml`,
  };
}
