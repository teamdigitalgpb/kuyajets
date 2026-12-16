"use client";

import { useInventory } from "@/lib/useInventory";
import { ProductCard } from "./ProductCard";

export function Featured() {
  const { products } = useInventory();
  const list = products.filter((p) => p.featured).slice(0, 4);
  return (
    <div className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-4">
      {list.map((p) => <ProductCard key={p.id} product={p} />)}
    </div>
  );
}
