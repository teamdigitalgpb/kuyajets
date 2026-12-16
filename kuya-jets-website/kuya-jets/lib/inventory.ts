/** Inventory types and stock rules shared by the catalog and the admin. */

export const CATEGORIES = [
  { id: "moto-tires", name: "Motorcycle tires", blurb: "Street, scooter and dual-sport sizes" },
  { id: "car-tires", name: "Car tires", blurb: "Passenger car and light truck tires" },
  { id: "moto-parts", name: "Motorcycle parts", blurb: "Brakes, chains, plugs, filters and more" },
  { id: "accessories", name: "Motorcycle accessories", blurb: "Helmets, mirrors, lights and gear" },
  { id: "tire-care", name: "Tire care", blurb: "Sealants, tubes and repair kits" },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]["id"];

export interface Product {
  /** Unique, never reused. Used in URLs and by the admin. */
  id: string;
  name: string;
  brand: string;
  category: CategoryId;
  description: string;
  /** Selling price in Philippine pesos. */
  price: number;
  /** Units physically on the shelf right now. */
  quantity: number;
  /** Optional per-product "low stock" point. Defaults to LOW_STOCK_DEFAULT. */
  lowStockAt?: number;
  /** Image path in /public or a full URL. Leave empty to show the category drawing. */
  image?: string;
  /** Set false to hide the price/stock and show "Not available" (e.g. discontinued). */
  available?: boolean;
  featured?: boolean;
  /** ISO date of the last stock count. */
  updatedAt?: string;
}

export const LOW_STOCK_DEFAULT = 3;

export type StockStatus = "in" | "low" | "out" | "unavailable";

/** Stock status is never typed by hand: it always follows the quantity. */
export function stockStatus(p: Pick<Product, "quantity" | "lowStockAt" | "available">): StockStatus {
  if (p.available === false) return "unavailable";
  if (p.quantity <= 0) return "out";
  if (p.quantity <= (p.lowStockAt ?? LOW_STOCK_DEFAULT)) return "low";
  return "in";
}

export const STATUS_LABEL: Record<StockStatus, string> = {
  in: "In stock",
  low: "Low stock",
  out: "Out of stock",
  unavailable: "Not available",
};

export const peso = (n: number) =>
  new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP", maximumFractionDigits: 0 }).format(n);

export const categoryName = (id: string) => CATEGORIES.find((c) => c.id === id)?.name ?? id;
