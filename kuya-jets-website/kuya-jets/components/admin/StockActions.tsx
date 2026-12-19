"use client";

import { ActionForm, Dialog } from "@/components/admin/client";
import { Field } from "@/components/ui/form";
import { stockCount, stockIn, stockOut } from "@/app/admin/(panel)/inventory/actions";

type P = { id: number; name: string; sku: string; stockQty: number; reservedQty: number };

/** Stock in / Stock out / Count buttons for one product, each opening a small dialog. */
export function StockActions({ product: p, canMove, canAdjust, size = "sm" }: { product: P; canMove: boolean; canAdjust: boolean; size?: "sm" | "md" }) {
  const cls = size === "sm" ? "abtn-ghost min-h-9 px-2.5 text-sm" : "abtn-ghost";
  const head = (
    <p className="rounded-[3px] bg-whitewash px-3 py-2 text-sm">
      <span className="font-semibold">{p.name}</span> · {p.sku}
      <br />
      In stock: <strong>{p.stockQty}</strong>
      {p.reservedQty > 0 && <> · reserved for customers: <strong>{p.reservedQty}</strong></>}
    </p>
  );
  return (
    <div className="flex flex-wrap gap-1.5">
      {canMove && (
        <Dialog trigger="Stock in" title="Stock in" triggerClass={cls}>
          <ActionForm action={stockIn} submitLabel="Add to stock" pendingText="Saving…">
            {(fe) => (
              <>
                {head}
                <input type="hidden" name="productId" value={p.id} />
                <Field label="Quantity received" error={fe.qty}>{(a) => <input {...a} name="qty" type="number" inputMode="numeric" min={1} required autoFocus className="admin-field" />}</Field>
                <Field label="Reference" optional hint="Supplier invoice or delivery receipt number" error={fe.reference}>{(a) => <input {...a} name="reference" maxLength={80} className="admin-field" />}</Field>
                <Field label="Remarks" optional error={fe.reason}>{(a) => <input {...a} name="reason" maxLength={300} placeholder="e.g. Delivery from supplier" className="admin-field" />}</Field>
              </>
            )}
          </ActionForm>
        </Dialog>
      )}
      {canMove && (
        <Dialog trigger="Stock out" title="Stock out" triggerClass={cls}>
          <ActionForm action={stockOut} submitLabel="Take out of stock" pendingText="Saving…">
            {(fe) => (
              <>
                {head}
                <p className="text-sm text-muted">For damaged items, parts used in repairs or transfers. To sell an item, use <strong>Record sale</strong> instead so it shows in sales reports.</p>
                <input type="hidden" name="productId" value={p.id} />
                <Field label="Quantity" error={fe.qty}>{(a) => <input {...a} name="qty" type="number" inputMode="numeric" min={1} max={p.stockQty - p.reservedQty} required autoFocus className="admin-field" />}</Field>
                <Field label="Reason" error={fe.reason}>{(a) => <input {...a} name="reason" maxLength={300} required placeholder="e.g. Damaged, used for repair job #12" className="admin-field" />}</Field>
              </>
            )}
          </ActionForm>
        </Dialog>
      )}
      {canAdjust && (
        <Dialog trigger="Count" title="Correct the stock count" triggerClass={cls}>
          <ActionForm action={stockCount} submitLabel="Save count" pendingText="Saving…">
            {(fe) => (
              <>
                {head}
                <input type="hidden" name="productId" value={p.id} />
                <Field label="Units actually on the shelf" error={fe.counted}>{(a) => <input {...a} name="counted" type="number" inputMode="numeric" min={0} defaultValue={p.stockQty} required autoFocus className="admin-field" />}</Field>
                <Field label="Reason" error={fe.reason} hint="Saved in the stock history.">{(a) => <input {...a} name="reason" maxLength={300} required defaultValue="Physical count" className="admin-field" />}</Field>
              </>
            )}
          </ActionForm>
        </Dialog>
      )}
    </div>
  );
}
