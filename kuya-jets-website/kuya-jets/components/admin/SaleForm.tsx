"use client";

import { useState } from "react";
import { ActionForm } from "@/components/admin/client";
import { ProductPicker } from "@/components/admin/ProductPicker";
import { Field } from "@/components/ui/form";
import { createSale } from "@/app/admin/(panel)/sales/actions";
import type { PickerProduct } from "@/app/admin/(panel)/products/search";
import { peso } from "@/lib/format";
import { PAYMENT_LABEL } from "@/lib/payment";

type Line = { product: PickerProduct; qty: number; unitPrice: string };


export function SaleForm({
  initial = [],
  inquiry,
  now,
}: {
  initial?: Line[];
  inquiry?: { id: number; ref: string; customerId: number; customerName: string; reservedQty: number; productId: number | null };
  now: string;
}) {
  const [lines, setLines] = useState<Line[]>(initial);
  const [discount, setDiscount] = useState("");
  const subtotal = lines.reduce((s, l) => s + l.qty * (Number(l.unitPrice) || 0), 0);
  const total = Math.max(0, subtotal - (Number(discount) || 0));

  const add = (p: PickerProduct) =>
    setLines((ls) => (ls.some((l) => l.product.id === p.id) ? ls.map((l) => (l.product.id === p.id ? { ...l, qty: l.qty + 1 } : l)) : [...ls, { product: p, qty: 1, unitPrice: p.price }]));
  const update = (i: number, patch: Partial<Line>) => setLines((ls) => ls.map((l, n) => (n === i ? { ...l, ...patch } : l)));

  return (
    <ActionForm action={createSale} submitLabel={`Save sale · ${peso(total)}`} pendingText="Saving sale…" className="grid gap-5">
      {(fe) => (
        <>
          <input type="hidden" name="items" value={JSON.stringify(lines.map((l) => ({ productId: l.product.id, qty: l.qty, unitPrice: Number(l.unitPrice) || 0 })))} />
          {inquiry && <input type="hidden" name="inquiryId" value={inquiry.id} />}
          {inquiry && <input type="hidden" name="customerId" value={inquiry.customerId} />}

          <section className="panel p-4">
            <h2 className="mb-3 font-sans text-lg font-bold normal-case tracking-normal">Items sold</h2>
            <ProductPicker onPick={add} autoFocus={!initial.length} placeholder="Scan or type SKU, or search by name" />
            {fe.items && <p className="mt-2 text-sm font-semibold text-signal">{fe.items}</p>}
            {lines.length > 0 ? (
              <div className="-mx-4 mt-4 overflow-x-auto px-4">
                <table className="tbl min-w-[620px]">
                  <thead><tr><th>Item</th><th className="num">Qty</th><th className="num">Unit price (₱)</th><th className="num">Line total</th><th><span className="sr-only">Remove</span></th></tr></thead>
                  <tbody>
                    {lines.map((l, i) => {
                      const avail = l.product.stockQty - l.product.reservedQty + (inquiry?.productId === l.product.id ? inquiry.reservedQty : 0);
                      return (
                        <tr key={l.product.id}>
                          <td>
                            <span className="font-semibold">{l.product.name}</span>
                            <span className="block text-xs text-muted"><span className="font-mono">{l.product.sku}</span> · {avail} available</span>
                            {l.qty > avail && <span className="block text-xs font-semibold text-signal">Only {avail} available: the sale will be refused.</span>}
                          </td>
                          <td className="num"><input aria-label={`Quantity of ${l.product.name}`} type="number" min={1} value={l.qty} onChange={(e) => update(i, { qty: Math.max(1, Math.floor(Number(e.target.value) || 1)) })} className="admin-field w-20 text-right" /></td>
                          <td className="num"><input aria-label={`Unit price of ${l.product.name}`} type="number" min={0} step="0.01" value={l.unitPrice} onChange={(e) => update(i, { unitPrice: e.target.value })} className="admin-field w-28 text-right" /></td>
                          <td className="num font-semibold">{peso(l.qty * (Number(l.unitPrice) || 0))}</td>
                          <td className="text-right"><button type="button" onClick={() => setLines((ls) => ls.filter((_, n) => n !== i))} className="abtn-ghost min-h-8 px-2 text-xs">Remove</button></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="mt-3 text-sm text-muted">No items yet. Search above to add the first one.</p>
            )}
            <div className="mt-4 ml-auto grid max-w-xs gap-2 text-right">
              <p className="flex justify-between"><span className="text-muted">Subtotal</span><span>{peso(subtotal)}</span></p>
              <label className="flex items-center justify-between gap-3"><span className="text-muted">Discount (₱)</span><input name="discount" type="number" min={0} step="0.01" value={discount} onChange={(e) => setDiscount(e.target.value)} className="admin-field w-28 text-right" /></label>
              {fe.discount && <p className="text-sm font-semibold text-signal">{fe.discount}</p>}
              <p className="flex justify-between text-xl font-bold"><span>Total</span><span>{peso(total)}</span></p>
            </div>
          </section>

          <section className="panel grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-4">
            <h2 className="font-sans text-lg font-bold normal-case tracking-normal sm:col-span-2 lg:col-span-4">Payment and reference</h2>
            <Field label="Date and time" error={fe.soldAt}>{(a) => <input {...a} name="soldAt" type="datetime-local" defaultValue={now} required className="admin-field" />}</Field>
            <Field label="Payment" error={fe.paymentMethod}>{(a) => <select {...a} name="paymentMethod" className="admin-field">{Object.entries(PAYMENT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>}</Field>
            <Field label="Receipt / reference no." optional error={fe.refNo} hint="Blank = automatic (e.g. S-2026-000123). Type the POS receipt number if there is one.">{(a) => <input {...a} name="refNo" maxLength={40} className="admin-field" />}</Field>
            <Field label="Notes" optional error={fe.notes}>{(a) => <input {...a} name="notes" maxLength={500} className="admin-field" />}</Field>
          </section>

          <section className="panel grid gap-4 p-4 sm:grid-cols-3">
            <h2 className="font-sans text-lg font-bold normal-case tracking-normal sm:col-span-3">Customer <span className="text-sm font-normal text-muted">(optional)</span></h2>
            {inquiry ? (
              <p className="sm:col-span-3">Linked to inquiry <strong>{inquiry.ref}</strong> from <strong>{inquiry.customerName}</strong>. Saving marks the inquiry completed{inquiry.reservedQty ? " and uses the units held for them" : ""}.</p>
            ) : (
              <>
                <Field label="Name" optional error={fe.customerName}>{(a) => <input {...a} name="customerName" maxLength={80} className="admin-field" />}</Field>
                <Field label="Mobile" optional error={fe.customerMobile} hint="With a number or email, the sale is added to the customer's history.">{(a) => <input {...a} name="customerMobile" type="tel" maxLength={30} className="admin-field" />}</Field>
                <Field label="Email" optional error={fe.customerEmail}>{(a) => <input {...a} name="customerEmail" type="email" maxLength={120} className="admin-field" />}</Field>
              </>
            )}
          </section>
        </>
      )}
    </ActionForm>
  );
}
