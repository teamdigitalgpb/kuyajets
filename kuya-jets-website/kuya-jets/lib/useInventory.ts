"use client";

import { useEffect, useState } from "react";
import { products as fileProducts } from "@/data/products";
import type { CategoryId, Product } from "@/lib/inventory";
import { supabaseEnabled } from "@/lib/config";
import type { ProductRow } from "@/lib/supabase";

export function rowToProduct(r: ProductRow): Product {
  return {
    id: r.id,
    name: r.name,
    brand: r.brand,
    category: r.category as CategoryId,
    description: r.description,
    price: Number(r.price),
    quantity: r.quantity,
    lowStockAt: r.low_stock_at ?? undefined,
    image: r.image_url ?? undefined,
    available: r.available,
    featured: r.featured,
    updatedAt: r.updated_at,
  };
}

type State =
  | { status: "ready"; products: Product[]; source: "file" | "database" }
  | { status: "loading"; products: Product[]; source: "file" | "database" }
  | { status: "error"; products: Product[]; source: "file"; message: string };

/**
 * Returns the product list. Uses data/products.ts unless Supabase is
 * configured, in which case it loads live stock from the database (and keeps
 * the file list on screen while it loads, or if the database can't be reached).
 */
export function useInventory(): State {
  const [state, setState] = useState<State>(
    supabaseEnabled
      ? { status: "loading", products: fileProducts, source: "database" }
      : { status: "ready", products: fileProducts, source: "file" },
  );

  useEffect(() => {
    if (!supabaseEnabled) return;
    let cancelled = false;
    // Loaded only when Supabase is configured, so the default site stays light.
    import("@/lib/supabase")
      .then(({ supabase }) => supabase().from("products")
      .select("*")
      .order("name"))
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error || !data) {
          setState({
            status: "error",
            products: fileProducts,
            source: "file",
            message: "Live stock couldn't be loaded, so you're seeing the last saved list.",
          });
        } else {
          setState({ status: "ready", products: (data as ProductRow[]).map(rowToProduct), source: "database" });
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return state;
}
