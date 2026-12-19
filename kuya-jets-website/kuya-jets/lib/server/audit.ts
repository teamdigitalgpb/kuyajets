import "server-only";
import { db, schema, type Executor } from "@/db";
import { clientIp } from "./request";

/** Records an important administrative change in the activity log. */
export async function audit(
  entry: { userId: string | null; action: string; entity: string; entityId?: string | number | null; summary: string; details?: unknown },
  ex: Executor = db,
) {
  let ip: string | null = null;
  try {
    ip = await clientIp();
  } catch {
    /* outside a request (scripts) */
  }
  await ex.insert(schema.activityLogs).values({
    userId: entry.userId,
    action: entry.action,
    entity: entry.entity,
    entityId: entry.entityId == null ? null : String(entry.entityId),
    summary: entry.summary,
    details: entry.details ?? null,
    ip,
  });
}
