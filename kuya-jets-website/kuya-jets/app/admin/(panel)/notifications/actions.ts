"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import { run, type ActionResult } from "@/lib/server/action";
import { authorize } from "@/lib/server/auth";

const N = schema.notifications;

export async function markRead(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const me = await authorize();
    const id = z.coerce.number().int().positive().parse(fd.get("id"));
    await db.update(N).set({ readAt: new Date() }).where(and(eq(N.id, id), eq(N.userId, me.id), isNull(N.readAt)));
    revalidatePath("/admin", "layout");
    return { ok: true };
  });
}

export async function markAllRead(_prev: ActionResult, _fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const me = await authorize();
    await db.update(N).set({ readAt: new Date() }).where(and(eq(N.userId, me.id), isNull(N.readAt)));
    revalidatePath("/admin", "layout");
    return { ok: true, message: "All marked as read." };
  });
}
