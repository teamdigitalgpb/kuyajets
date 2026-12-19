import { z } from "zod";

const t = (max: number) => z.string().trim().max(max, `Use at most ${max} characters.`);
const optionalInt = (label: string) =>
  z
    .union([z.literal(""), z.coerce.number({ message: `${label} must be a number.` }).int(`${label} must be a whole number.`).min(0, `${label} can't be negative.`).max(1_000_000)])
    .optional()
    .transform((v) => (v === "" || v === undefined ? null : v));
const money = (label: string) =>
  z.coerce
    .number({ message: `Enter the ${label} in pesos.` })
    .min(0, `The ${label} can't be negative.`)
    .max(10_000_000, `That ${label} looks too high.`)
    .refine((v) => Math.round(v * 100) === v * 100, "Use at most 2 decimal places.");

export const SKU_RE = /^[A-Z0-9][A-Z0-9._/-]{0,39}$/;

export const productSchema = z.object({
  id: z.coerce.number().int().positive().optional().or(z.literal("").transform(() => undefined)),
  sku: t(40)
    .transform((v) => v.toUpperCase().replace(/\s+/g, "-"))
    .refine((v) => SKU_RE.test(v), "Use letters, numbers, dashes, dots or slashes (no spaces)."),
  name: t(160).min(2, "Enter the product name."),
  categoryId: z.coerce.number({ message: "Choose a category." }).int().positive("Choose a category."),
  brandId: z.coerce.number().int().positive().optional().or(z.literal("").transform(() => undefined)),
  newBrand: t(80).optional().default(""),
  description: t(4000).optional().default(""),
  specs: t(4000).optional().default(""),
  price: money("selling price"),
  costPrice: z.union([z.literal(""), money("cost price")]).optional().transform((v) => (v === "" || v === undefined ? null : v)),
  lowStockThreshold: optionalInt("The low-stock alert"),
  storageLocation: t(80).optional().default(""),
  status: z.enum(["active", "draft", "archived"]),
  featured: z.literal("on").optional().transform((v) => v === "on"),
  initialStock: optionalInt("Opening stock"),
});

/** "Label: value" lines → [{label, value}] */
export function parseSpecs(text: string) {
  return text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 40)
    .map((l) => {
      const i = l.indexOf(":");
      return i > 0 ? { label: l.slice(0, i).trim().slice(0, 60), value: l.slice(i + 1).trim().slice(0, 200) } : { label: l.slice(0, 60), value: "" };
    });
}

export const stockMoveSchema = z.object({
  productId: z.coerce.number().int().positive(),
  qty: z.coerce.number({ message: "Enter a quantity." }).int("Use a whole number.").min(1, "At least 1.").max(100_000, "That's too many for one entry."),
  reason: t(300).optional().default(""),
  reference: t(80).optional().default(""),
});

export const stockCountSchema = z.object({
  productId: z.coerce.number().int().positive(),
  counted: z.coerce.number({ message: "Enter the counted quantity." }).int("Use a whole number.").min(0, "Can't be negative.").max(1_000_000),
  reason: t(300).min(3, "Say why the count changed (e.g. physical count, damaged, found)."),
});

export const nameSchema = z.object({
  id: z.coerce.number().int().positive().optional().or(z.literal("").transform(() => undefined)),
  name: t(80).min(2, "Enter a name."),
  description: t(300).optional().default(""),
  sortOrder: z.coerce.number().int().min(0).max(10000).optional().default(0),
  active: z.literal("on").optional().transform((v) => v === "on"),
});

export const compatSchema = z.object({
  productId: z.coerce.number().int().positive(),
  vehicleType: z.enum(["motorcycle", "car", "universal"]),
  make: t(60).optional().default(""),
  model: t(80).min(1, "Enter the model (or 'All' for universal parts)."),
  yearFrom: optionalInt("Year"),
  yearTo: optionalInt("Year"),
  notes: t(200).optional().default(""),
}).refine((d) => !d.yearFrom || !d.yearTo || d.yearFrom <= d.yearTo, { message: "The first year must be before the last year.", path: ["yearTo"] });
