import { timingSafeEqual } from "node:crypto";
import { announceDueFollowUps } from "@/lib/server/notifications";

/**
 * Optional: lets a scheduler (cron, Vercel Cron, cron-job.org) send follow-up
 * reminders even when nobody has the admin open. Requires CRON_SECRET; call with
 * the header "Authorization: Bearer <CRON_SECRET>". Without CRON_SECRET it is off.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const got = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const ok = !!secret && got.length === secret.length && timingSafeEqual(Buffer.from(got), Buffer.from(secret));
  if (!ok) return new Response("Not found", { status: 404 });
  await announceDueFollowUps();
  return Response.json({ ok: true });
}
