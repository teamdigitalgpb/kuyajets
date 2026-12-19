"use client";

import { useState } from "react";
import { ActionForm } from "@/components/admin/client";
import { Field } from "@/components/ui/form";
import { saveProduct } from "@/app/admin/(panel)/products/actions";

type Opt = { id: number; name: string };
export type ProductFormValues = {
  id: number;
  sku: string;
  name: string;
  categoryId: number;
  brandId: number | null;
  description: string;
  specs: { label: string; value: string }[];
  price: string;
  costPrice: string | null;
  lowStockThreshold: number | null;
  storageLocation: string;
  status: "active" | "draft" | "archived";
  featured: boolean;
};

export function ProductForm({
  product,
  categories,
  brands,
  canCost,
  canArchive,
  defaultLowStock,
}: {
  product?: ProductFormValues;
  categories: Opt[];
  brands: Opt[];
  canCost: boolean;
  canArchive: boolean;
  defaultLowStock: number;
}) {
  const [newBrand, setNewBrand] = useState(false);
  const p = product;
  return (
    <ActionForm action={saveProduct} submitLabel={p ? "Save changes" : "Add product"} pendingText="Saving…" className="grid gap-6">
      {(fe) => (
        <>
          {p && <input type="hidden" name="id" value={p.id} />}
          <section className="panel grid gap-4 p-4 sm:grid-cols-2">
            <h2 className="font-sans text-lg font-bold normal-case tracking-normal sm:col-span-2">Basics</h2>
            <Field label="Product name" error={fe.name} className="sm:col-span-2">
              {(a) => <input {...a} name="name" defaultValue={p?.name} required maxLength={160} className="admin-field" />}
            </Field>
            <Field label="SKU / product code" error={fe.sku} hint="Unique. Letters, numbers and dashes, e.g. EOL12 or TIR-8090-17.">
              {(a) => <input {...a} name="sku" defaultValue={p?.sku} required maxLength={40} className="admin-field font-mono uppercase" autoCapitalize="characters" />}
            </Field>
            <Field label="Category" error={fe.categoryId}>
              {(a) => (
                <select {...a} name="categoryId" defaultValue={p?.categoryId ?? ""} required className="admin-field">
                  <option value="">Choose…</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              )}
            </Field>
            <Field label="Brand" optional error={fe.brandId || fe.newBrand}>
              {(a) =>
                newBrand ? (
                  <input {...a} name="newBrand" maxLength={80} placeholder="New brand name" className="admin-field" autoFocus />
                ) : (
                  <select {...a} name="brandId" defaultValue={p?.brandId ?? ""} className="admin-field">
                    <option value="">No brand</option>
                    {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </select>
                )
              }
            </Field>
            <div className="flex items-end">
              <button type="button" onClick={() => setNewBrand((v) => !v)} className="min-h-11 text-sm font-semibold text-enamel underline">
                {newBrand ? "Pick an existing brand" : "Brand not listed? Add a new one"}
              </button>
            </div>
            <Field label="Description" optional error={fe.description} className="sm:col-span-2" hint="Shown on the product page. Plain words a customer understands.">
              {(a) => <textarea {...a} name="description" rows={4} maxLength={4000} defaultValue={p?.description} className="admin-field py-2" />}
            </Field>
            <Field label="Specifications" optional error={fe.specs} className="sm:col-span-2" hint="One per line, as “Label: value”. For example “Size: 80/90-17”.">
              {(a) => <textarea {...a} name="specs" rows={4} maxLength={4000} defaultValue={p?.specs.map((s) => `${s.label}: ${s.value}`).join("\n")} className="admin-field py-2 font-mono text-sm" />}
            </Field>
          </section>

          <section className="panel grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-4">
            <h2 className="font-sans text-lg font-bold normal-case tracking-normal sm:col-span-2 lg:col-span-4">Price and stock</h2>
            <Field label="Selling price (₱)" error={fe.price}>
              {(a) => <input {...a} name="price" type="number" inputMode="decimal" step="0.01" min={0} defaultValue={p?.price} required className="admin-field" />}
            </Field>
            {canCost && (
              <Field label="Cost price (₱)" optional error={fe.costPrice} hint="Admin only. Never shown on the website.">
                {(a) => <input {...a} name="costPrice" type="number" inputMode="decimal" step="0.01" min={0} defaultValue={p?.costPrice ?? ""} className="admin-field" />}
              </Field>
            )}
            <Field label="Low-stock alert at" optional error={fe.lowStockThreshold} hint={`Blank = store default (${defaultLowStock}).`}>
              {(a) => <input {...a} name="lowStockThreshold" type="number" inputMode="numeric" min={0} defaultValue={p?.lowStockThreshold ?? ""} className="admin-field" />}
            </Field>
            <Field label="Storage location" optional error={fe.storageLocation} hint="e.g. Shelves 12">
              {(a) => <input {...a} name="storageLocation" maxLength={80} defaultValue={p?.storageLocation} className="admin-field" />}
            </Field>
            {!p && (
              <Field label="Opening stock" optional error={fe.initialStock} hint="Units in the shop now. Later changes go through Stock in / out.">
                {(a) => <input {...a} name="initialStock" type="number" inputMode="numeric" min={0} defaultValue={0} className="admin-field" />}
              </Field>
            )}
          </section>

          <section className="panel grid gap-4 p-4 sm:grid-cols-2">
            <h2 className="font-sans text-lg font-bold normal-case tracking-normal sm:col-span-2">Visibility</h2>
            <Field label="Status" error={fe.status} hint="Only Active products appear on the website.">
              {(a) => (
                <select {...a} name="status" defaultValue={p?.status ?? "active"} className="admin-field">
                  <option value="active">Active (on the website)</option>
                  <option value="draft">Draft (hidden)</option>
                  {(canArchive || p?.status === "archived") && <option value="archived">Archived (hidden, kept for history)</option>}
                </select>
              )}
            </Field>
            <label className="flex items-center gap-3 self-end pb-2">
              <input type="checkbox" name="featured" defaultChecked={p?.featured} className="size-5 accent-enamel" />
              <span>Feature on the home page</span>
            </label>
          </section>
        </>
      )}
    </ActionForm>
  );
}
