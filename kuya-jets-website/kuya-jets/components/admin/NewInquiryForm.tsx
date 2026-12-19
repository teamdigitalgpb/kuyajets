"use client";

import { useState } from "react";
import { ActionForm } from "@/components/admin/client";
import { ProductPicker } from "@/components/admin/ProductPicker";
import { Field } from "@/components/ui/form";
import { createInquiry } from "@/app/admin/(panel)/inquiries/actions";
import type { PickerProduct } from "@/app/admin/(panel)/products/search";

export function NewInquiryForm() {
  const [product, setProduct] = useState<PickerProduct | null>(null);
  return (
    <ActionForm action={createInquiry} submitLabel="Save inquiry" className="panel grid gap-4 p-4 sm:grid-cols-2">
      {(fe) => (
        <>
          <Field label="Came from" className="sm:col-span-2">
            {(a) => (
              <select {...a} name="source" defaultValue="phone" className="admin-field">
                <option value="phone">Phone call</option>
                <option value="walk_in">Walk-in</option>
                <option value="facebook">Facebook / Messenger</option>
                <option value="other">Other</option>
              </select>
            )}
          </Field>
          <Field label="Customer name" error={fe.name}>{(a) => <input {...a} name="name" maxLength={80} required className="admin-field" />}</Field>
          <Field label="Mobile number" optional error={fe.mobile} hint="Used to find an existing customer.">{(a) => <input {...a} name="mobile" type="tel" maxLength={30} className="admin-field" />}</Field>
          <Field label="Email" optional error={fe.email}>{(a) => <input {...a} name="email" type="email" maxLength={120} className="admin-field" />}</Field>
          <Field label="Vehicle" optional error={fe.vehicle}>{(a) => <input {...a} name="vehicle" maxLength={120} className="admin-field" />}</Field>
          <div className="sm:col-span-2">
            <p className="mb-1.5 font-semibold">Product <span className="font-normal text-muted">(optional)</span></p>
            {product ? (
              <div className="flex items-center justify-between gap-2 rounded-[3px] border-2 border-ink/15 bg-whitewash px-3 py-2">
                <span><strong>{product.name}</strong> <span className="font-mono text-sm text-muted">{product.sku}</span></span>
                <button type="button" onClick={() => setProduct(null)} className="text-sm font-semibold text-enamel underline">Change</button>
                <input type="hidden" name="productId" value={product.id} />
              </div>
            ) : (
              <ProductPicker onPick={setProduct} />
            )}
          </div>
          <Field label="Quantity" error={fe.quantity}>{(a) => <input {...a} name="quantity" type="number" min={1} max={999} defaultValue={1} className="admin-field" />}</Field>
          <Field label="What they asked" optional error={fe.message} className="sm:col-span-2">{(a) => <textarea {...a} name="message" rows={3} maxLength={1000} className="admin-field py-2" />}</Field>
        </>
      )}
    </ActionForm>
  );
}
