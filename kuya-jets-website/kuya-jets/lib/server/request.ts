import "server-only";
import { headers } from "next/headers";

/** Best-effort client IP (first hop of x-forwarded-for, as set by Vercel / nginx). */
export async function clientIp() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}
export async function userAgent() {
  return (await headers()).get("user-agent")?.slice(0, 300) ?? "";
}
