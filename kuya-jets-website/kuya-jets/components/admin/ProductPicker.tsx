"use client";

import { useEffect, useId, useRef, useState } from "react";
import { searchProducts, type PickerProduct } from "@/app/admin/(panel)/products/search";
import { peso } from "@/lib/format";

/** Accessible combobox: type a name or SKU, pick with arrows + Enter or a tap. */
export function ProductPicker({ onPick, placeholder = "Search product name or SKU", autoFocus }: { onPick: (p: PickerProduct) => void; placeholder?: string; autoFocus?: boolean }) {
  const [q, setQ] = useState("");
  const [items, setItems] = useState<PickerProduct[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [loading, setLoading] = useState(false);
  const id = useId();
  const seq = useRef(0);

  useEffect(() => {
    const n = ++seq.current;
    if (!q.trim()) {
      setItems([]);
      return;
    }
    setLoading(true);
    const t = setTimeout(async () => {
      const r = await searchProducts(q).catch(() => []);
      if (n === seq.current) {
        setItems(r);
        setActive(0);
        setOpen(true);
        setLoading(false);
      }
    }, 200);
    return () => clearTimeout(t);
  }, [q]);

  const pick = (p: PickerProduct) => {
    onPick(p);
    setQ("");
    setItems([]);
    setOpen(false);
  };

  return (
    <div className="relative">
      <input
        role="combobox"
        aria-expanded={open && items.length > 0}
        aria-controls={`${id}-list`}
        aria-activedescendant={open && items[active] ? `${id}-${items[active].id}` : undefined}
        aria-autocomplete="list"
        value={q}
        autoFocus={autoFocus}
        onChange={(e) => setQ(e.target.value)}
        onFocus={() => items.length && setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, items.length - 1)); }
          if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
          if (e.key === "Enter" && open && items[active]) { e.preventDefault(); pick(items[active]); }
          if (e.key === "Escape") setOpen(false);
        }}
        placeholder={placeholder}
        className="admin-field"
        aria-label="Find a product"
      />
      {loading && <span className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin rounded-full border-2 border-ink/30 border-t-ink motion-reduce:animate-none" aria-hidden="true" />}
      {open && q.trim() && (
        <ul id={`${id}-list`} role="listbox" className="absolute z-20 mt-1 max-h-80 w-full overflow-y-auto rounded-[3px] border-2 border-ink/20 bg-board shadow-lg">
          {items.length === 0 && !loading && <li className="px-3 py-2 text-sm text-muted">No active product matches “{q}”.</li>}
          {items.map((p, i) => {
            const avail = p.stockQty - p.reservedQty;
            return (
              <li
                key={p.id}
                id={`${id}-${p.id}`}
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => { e.preventDefault(); pick(p); }}
                onMouseEnter={() => setActive(i)}
                className="cursor-pointer px-3 py-2 aria-selected:bg-enamel/10"
              >
                <span className="font-semibold">{p.name}</span>
                <span className="block text-xs text-muted"><span className="font-mono">{p.sku}</span> · {peso(p.price)} · {avail > 0 ? `${avail} available` : "none available"}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
