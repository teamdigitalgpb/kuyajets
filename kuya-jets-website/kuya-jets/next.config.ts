import type { NextConfig } from "next";

// Product photos on S3-compatible storage are served from S3_PUBLIC_URL (or the endpoint).
const remote = [process.env.S3_PUBLIC_URL, process.env.S3_ENDPOINT]
  .filter(Boolean)
  .map((u) => new URL(u as string))
  .map((u) => ({ protocol: u.protocol.replace(":", "") as "https" | "http", hostname: u.hostname, pathname: "/**" }));

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  ...(process.env.NODE_ENV === "production" ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }] : []),
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: { remotePatterns: remote },
  // sharp and pg are server-only native/Node packages.
  serverExternalPackages: ["sharp", "pg"],
  experimental: {
    // Product photo uploads go through server actions; allow up to ~7 MB (limit enforced in lib/server/images.ts).
    serverActions: { bodySizeLimit: "7mb" },
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/admin/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }, { key: "Cache-Control", value: "no-store" }] },
    ];
  },
};

export default nextConfig;
