"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { formObject, run, type ActionResult } from "@/lib/server/action";
import { audit } from "@/lib/server/audit";
import { authorize } from "@/lib/server/auth";
import { getSettings } from "@/lib/server/settings";
import { changeStock, setCountedStock } from "@/lib/server/stock";
import { stockCountSchema, stockMoveSchema } from "@/lib/validation/admin";

/** Stock in: deliveries, returns from customers, transfers in. */
export async function stockIn(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const user = await authorize("stock.move");
    const d = stockMoveSchema.parse(formObject(fd));
    const { defaultLowStock } = (await getSettings()).inventory;
    const r = await db.transaction((tx) =>
      changeStock(tx, { productId: d.productId, type: "stock_in", delta: d.qty, userId: user.id, reason: d.reason || "Stock received", reference: d.reference, defaultLowStock }),
    );
    await audit({ userId: user.id, action: "stock.in", entity: "product", entityId: d.productId, summary: `Stock in +${d.qty} ${r.name} (${r.prevQty} → ${r.newQty})` });
    revalidatePath("/", "layout");
    return { ok: true, message: `Added ${d.qty}. ${r.name} now has ${r.newQty}.` };
  });
}

/** Stock out: damaged, used in repairs, transfers out. (Sales are recorded in Sales so they're counted in reports.) */
export async function stockOut(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const user = await authorize("stock.move");
    const d = stockMoveSchema.parse(formObject(fd));
    const { defaultLowStock } = (await getSettings()).inventory;
    const r = await db.transaction((tx) =>
      changeStock(tx, { productId: d.productId, type: "stock_out", delta: -d.qty, userId: user.id, reason: d.reason || "Stock out", reference: d.reference, defaultLowStock }),
    );
    await audit({ userId: user.id, action: "stock.out", entity: "product", entityId: d.productId, summary: `Stock out −${d.qty} ${r.name} (${r.prevQty} → ${r.newQty})` });
    revalidatePath("/", "layout");
    return { ok: true, message: `Took out ${d.qty}. ${r.name} now has ${r.newQty}.` };
  });
}

/** Adjustment: set the quantity to what was physically counted. */
export async function stockCount(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const user = await authorize("stock.adjust");
    const d = stockCountSchema.parse(formObject(fd));
    const { defaultLowStock } = (await getSettings()).inventory;
    const r = await db.transaction((tx) => setCountedStock(tx, { productId: d.productId, counted: d.counted, userId: user.id, reason: d.reason, defaultLowStock }));
    if (!r.unchanged) {
      await audit({ userId: user.id, action: "stock.adjust", entity: "product", entityId: d.productId, summary: `Adjusted ${r.name}: ${r.prevQty} → ${r.newQty} (${d.reason})` });
    }
    revalidatePath("/", "layout");
    return { ok: true, message: r.unchanged ? `Count confirmed: ${r.newQty}.` : `${r.name} set to ${r.newQty} (was ${r.prevQty}).` };
  });
}
