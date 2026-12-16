import type { NextConfig } from "next";

// Static export: the whole site builds to /out and can be hosted on any
// static host (Vercel, Netlify, Cloudflare Pages, GitHub Pages).
const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
};

export default nextConfig;
