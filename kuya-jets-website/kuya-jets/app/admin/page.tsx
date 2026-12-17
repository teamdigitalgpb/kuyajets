"use client";

import type { Session } from "@supabase/supabase-js";
import { useCallback, useEffect, useMemo, useState } from "react";
import { products as fileProducts } from "@/data/products";
import { CATEGORIES, peso, stockStatus, type CategoryId, type Product } from "@/lib/inventory";
import { supabase, supabaseEnabled, type ProductRow } from "@/lib/supabase";
import { rowToProduct } from "@/lib/useInventory";
import { StockBadge } from "@/components/StockBadge";

/* ---------- Not configured: explain how to turn it on ---------- */
function SetupGuide() {
  return (
    <div className="mx-auto max-w-2xl space-y-5 text-lg">
      <h1 className="text-5xl font-bold">Staff inventory</h1>
      <p className="text-muted">
        The online stock editor isn&rsquo;t switched on yet. Right now the catalog reads from <code className="rounded bg-board px-1.5">data/products.ts</code>, which you edit and redeploy.
      </p>
      <div className="rounded-[3px] border-2 border-ink bg-board p-6">
        <h2 className="text-2xl font-semibold">Turn on the staff editor</h2>
        <ol className="mt-3 list-decimal space-y-2 pl-6 text-base text-muted">
          <li>Create a free project at supabase.com.</li>
          <li>In its SQL Editor, run <code>supabase/schema.sql</code> from this project.</li>
          <li>Add a staff login under Authentication &gt; Users, then run the <code>insert into public.staff</code> line at the end of the schema file with that email.</li>
          <li>Put the project URL and anon key in <code>.env.local</code> (see <code>.env.example</code>) and in your host&rsquo;s environment settings, then rebuild.</li>
          <li>Come back to <code>/admin</code>, sign in, and press &ldquo;Copy file products into the database&rdquo; once.</li>
        </ol>
      </div>
    </div>
  );
}

/* ---------- Sign in ---------- */
function SignIn() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="mx-auto max-w-sm space-y-4 rounded-[3px] border-2 border-ink bg-board p-6"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setErr(null);
        const { error } = await supabase().auth.signInWithPassword({ email, password });
        setBusy(false);
        if (error) setErr("That email and password don't match a staff account.");
      }}
    >
      <h1 className="text-4xl font-bold">Staff sign in</h1>
      <label className="block"><span className="text-sm font-medium">Email</span><input className="field mt-1" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
      <label className="block"><span className="text-sm font-medium">Password</span><input className="field mt-1" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
      {err && <p className="text-sm text-signal" role="alert">{err}</p>}
      <button className="btn-jet w-full" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
    </form>
  );
}

/* ---------- Editor ---------- */
const empty: Product = { id: "", name: "", brand: "", category: "moto-tires", description: "", price: 0, quantity: 0, available: true, featured: false };

const toRow = (p: Product) => ({
  id: p.id.trim(),
  name: p.name.trim(),
  brand: p.brand.trim(),
  category: p.category,
  description: p.description.trim(),
  price: p.price,
  quantity: p.quantity,
  low_stock_at: p.lowStockAt ?? null,
  image_url: p.image ?? null,
  available: p.available !== false,
  featured: Boolean(p.featured),
});

function ProductForm({ initial, isNew, onSaved, onCancel }: { initial: Product; isNew: boolean; onSaved: () => void; onCancel: () => void }) {
  const [p, setP] = useState<Product>(initial);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof Product>(k: K, v: Product[K]) => setP((x) => ({ ...x, [k]: v }));

  const upload = async (file: File) => {
    if (!p.id.trim()) return setErr("Enter the product ID before adding a photo.");
    setBusy(true);
    const path = `${p.id.trim()}/${Date.now()}-${file.name.replace(/[^\w.-]/g, "_")}`;
    const { error } = await supabase().storage.from("product-images").upload(path, file, { upsert: true, contentType: file.type });
    setBusy(false);
    if (error) return setErr(`Photo upload failed: ${error.message}`);
    set("image", supabase().storage.from("product-images").getPublicUrl(path).data.publicUrl);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (!/^[A-Za-z0-9-]{2,20}$/.test(p.id.trim())) return setErr("Product ID must be 2–20 letters, numbers or dashes, e.g. MT-006.");
    setBusy(true);
    const q = isNew ? supabase().from("products").insert(toRow(p)) : supabase().from("products").update(toRow(p)).eq("id", p.id);
    const { error } = await q;
    setBusy(false);
    if (error) return setErr(error.code === "23505" ? "That product ID is already used. Pick a new one." : `Couldn't save: ${error.message}`);
    onSaved();
  };

  return (
    <form onSubmit={save} className="grid gap-4 rounded-[3px] border-2 border-enamel bg-board p-5 sm:grid-cols-2">
      <h2 className="text-3xl font-bold sm:col-span-2">{isNew ? "Add a product" : `Edit ${initial.id}`}</h2>
      <label><span className="text-sm font-medium">Product ID</span><input className="field mt-1" value={p.id} disabled={!isNew} onChange={(e) => set("id", e.target.value.toUpperCase())} required /></label>
      <label><span className="text-sm font-medium">Category</span>
        <select className="field mt-1" value={p.category} onChange={(e) => set("category", e.target.value as CategoryId)}>
          {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </label>
      <label className="sm:col-span-2"><span className="text-sm font-medium">Name</span><input className="field mt-1" value={p.name} onChange={(e) => set("name", e.target.value)} required /></label>
      <label><span className="text-sm font-medium">Brand</span><input className="field mt-1" value={p.brand} onChange={(e) => set("brand", e.target.value)} /></label>
      <label><span className="text-sm font-medium">Price (₱)</span><input className="field mt-1" type="number" min={0} step="1" inputMode="decimal" value={p.price} onChange={(e) => set("price", Number(e.target.value))} required /></label>
      <label><span className="text-sm font-medium">Quantity in store</span><input className="field mt-1" type="number" min={0} step="1" inputMode="numeric" value={p.quantity} onChange={(e) => set("quantity", Math.max(0, Math.floor(Number(e.target.value))))} required /></label>
      <label><span className="text-sm font-medium">Low stock at (optional)</span><input className="field mt-1" type="number" min={0} placeholder="3" value={p.lowStockAt ?? ""} onChange={(e) => set("lowStockAt", e.target.value === "" ? undefined : Number(e.target.value))} /></label>
      <label className="sm:col-span-2"><span className="text-sm font-medium">Short description</span><textarea className="field mt-1 min-h-24 py-2" value={p.description} onChange={(e) => set("description", e.target.value)} /></label>
      <label className="sm:col-span-2"><span className="text-sm font-medium">Photo</span>
        <input className="mt-1 block w-full text-sm" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
        {p.image && <span className="mt-1 block truncate text-sm text-muted">Current: {p.image}</span>}
      </label>
      <label className="flex min-h-11 items-center gap-3"><input type="checkbox" className="size-5 accent-jet" checked={p.available !== false} onChange={(e) => set("available", e.target.checked)} /> Available (untick to mark as not carried)</label>
      <label className="flex min-h-11 items-center gap-3"><input type="checkbox" className="size-5 accent-jet" checked={Boolean(p.featured)} onChange={(e) => set("featured", e.target.checked)} /> Show on home page</label>
      <p className="sm:col-span-2 text-sm text-muted">Status will show as: <StockBadge status={stockStatus(p)} /></p>
      {err && <p className="text-sm text-signal sm:col-span-2" role="alert">{err}</p>}
      <div className="flex gap-3 sm:col-span-2">
        <button className="btn-jet" disabled={busy}>{busy ? "Saving…" : isNew ? "Add product" : "Save changes"}</button>
        <button type="button" className="btn-ghost" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

function QtyStepper({ p, onChange }: { p: Product; onChange: (q: number) => void }) {
  return (
    <div className="inline-flex items-center rounded-[3px] border-2 border-ink">
      <button type="button" className="grid size-10 place-items-center text-xl hover:bg-whitewash" aria-label={`One less ${p.name}`} onClick={() => onChange(Math.max(0, p.quantity - 1))}>−</button>
      <span className="w-10 text-center font-semibold tabular-nums">{p.quantity}</span>
      <button type="button" className="grid size-10 place-items-center text-xl hover:bg-whitewash" aria-label={`One more ${p.name}`} onClick={() => onChange(p.quantity + 1)}>+</button>
    </div>
  );
}

function Editor({ session }: { session: Session }) {
  const [rows, setRows] = useState<Product[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ p: Product; isNew: boolean } | null>(null);
  const [q, setQ] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase().from("products").select("*").order("id");
    if (error) setErr(`Couldn't load products: ${error.message}`);
    else setRows((data as ProductRow[]).map(rowToProduct));
  }, []);
  useEffect(() => { load(); }, [load]);

  const setQty = async (p: Product, quantity: number) => {
    setRows((r) => r?.map((x) => (x.id === p.id ? { ...x, quantity } : x)) ?? r);
    const { error } = await supabase().from("products").update({ quantity }).eq("id", p.id);
    if (error) { setErr(`Couldn't update ${p.id}: ${error.message}. Is this login on the staff list?`); load(); }
  };

  const importFile = async () => {
    const { error } = await supabase().from("products").upsert(fileProducts.map(toRow), { onConflict: "id", ignoreDuplicates: true });
    if (error) setErr(`Import failed: ${error.message}`);
    else { setMsg(`Copied ${fileProducts.length} products from data/products.ts. Existing IDs were left unchanged.`); load(); }
  };

  const shown = useMemo(() => (rows ?? []).filter((p) => `${p.id} ${p.name} ${p.brand}`.toLowerCase().includes(q.toLowerCase())), [rows, q]);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-5xl font-bold">Staff inventory</h1>
          <p className="text-muted">Signed in as {session.user.email}. Changes show on the website straight away.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn-jet" onClick={() => setEditing({ p: empty, isNew: true })}>Add a product</button>
          <button className="btn-ghost" onClick={() => supabase().auth.signOut()}>Sign out</button>
        </div>
      </div>

      {err && <p className="mt-4 border-2 border-signal bg-board px-3 py-2 text-signal" role="alert">{err}</p>}
      {msg && <p className="mt-4 border-2 border-go bg-board px-3 py-2 text-go" role="status">{msg}</p>}

      {editing && (
        <div className="mt-6">
          <ProductForm key={editing.p.id || "new"} initial={editing.p} isNew={editing.isNew} onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); setMsg("Saved."); load(); }} />
        </div>
      )}

      {rows && rows.length === 0 && (
        <div className="mt-6 rounded-[3px] border border-dashed border-ink bg-board p-6">
          <p className="text-lg">The database has no products yet.</p>
          <button className="btn-ghost mt-3" onClick={importFile}>Copy file products into the database</button>
        </div>
      )}

      <input type="search" className="field mt-6 max-w-md" placeholder="Find by ID, name or brand" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Find a product" />

      {rows === null ? <p className="mt-6 text-muted">Loading inventory…</p> : (
        <div className="mt-4 overflow-x-auto rounded-[3px] border-2 border-ink bg-board">
          <table className="w-full min-w-[720px] text-left">
            <thead className="bg-whitewash text-sm text-muted">
              <tr><th className="p-3">ID</th><th className="p-3">Product</th><th className="p-3">Price</th><th className="p-3">Quantity</th><th className="p-3">Status</th><th className="p-3"><span className="sr-only">Actions</span></th></tr>
            </thead>
            <tbody className="divide-y divide-rule">
              {shown.map((p) => (
                <tr key={p.id}>
                  <td className="p-3 text-sm text-muted">{p.id}</td>
                  <td className="p-3"><p className="font-medium">{p.name}</p><p className="text-sm text-muted">{p.brand}</p></td>
                  <td className="p-3 tabular-nums">{peso(p.price)}</td>
                  <td className="p-3"><QtyStepper p={p} onChange={(n) => setQty(p, n)} /></td>
                  <td className="p-3"><StockBadge status={stockStatus(p)} /></td>
                  <td className="p-3 text-right"><button className="min-h-10 px-3 font-semibold text-enamel hover:underline" onClick={() => { setEditing({ p, isNew: false }); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Edit</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function AdminPage() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    if (!supabaseEnabled) return;
    supabase().auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase().auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  return (
    <section className="wrap py-12 sm:py-16">
      {!supabaseEnabled ? <SetupGuide /> : session === undefined ? <p className="text-muted">Checking sign-in…</p> : session ? <Editor session={session} /> : <SignIn />}
    </section>
  );
}
