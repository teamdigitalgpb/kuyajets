/**
 * Imports products and stock from the store's Excel inventory workbook
 * ("Kuya Jets IMS 2026.xlsm").
 *
 *   npm run import:ims -- "path/to/Kuya Jets IMS 2026.xlsm"            # dry run: shows what would happen
 *   npm run import:ims -- "path/to/Kuya Jets IMS 2026.xlsm" --commit   # writes to the database
 *
 * Options:
 *   --commit        Actually write. Without it nothing is changed.
 *   --publish       Import products as Active (shown on the website). Default: Draft,
 *                   so the owner can check prices and names before customers see them.
 *   --by EMAIL      Record the import under this admin account in the stock history.
 *   --include-labor Also import "Labor" items (repair services) as Draft products with no stock.
 *
 * What it reads:
 *   STORAGE sheet (from row 9): CATEGORY, ITEM CODE, ITEM NAME, RETAIL PRICE, INITIAL STOCK, LOCATION.
 *   INBOUND sheet (from row 10): ITEM CODE, QTY  (purchases)
 *   OUTBOUND sheet (from row 9): ITEM CODE, QTY  (sales)
 *   Stock = initial + inbound − outbound, the same formula as the workbook's ENDING STOCK.
 *
 * Rules:
 *   - Items whose computed stock is negative are imported with 0 and marked
 *     "needs recount", so staff count them and correct the number in Inventory.
 *   - Items with no item code are skipped and listed.
 *   - Item codes that already exist in the database are skipped (the import can be re-run safely).
 *   - Cost prices are NOT imported: the workbook has no reliable cost column.
 *   - Sales history is not imported as sales records; it is only used to compute stock.
 */
import "./env";
import { inArray, sql } from "drizzle-orm";
import ExcelJS from "exceljs";
import { createDb, createPool } from "../db/client";
import * as s from "../db/schema";
import { slugify } from "../lib/slug";

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith("--") && args[args.indexOf(a) - 1] !== "--by");
const COMMIT = args.includes("--commit");
const PUBLISH = args.includes("--publish");
const INCLUDE_LABOR = args.includes("--include-labor");
const byEmail = args.includes("--by") ? args[args.indexOf("--by") + 1]?.toLowerCase() : undefined;
const SKU_RE = /^[A-Z0-9][A-Z0-9._/-]{0,39}$/;

if (!file) {
  console.error('Usage: npm run import:ims -- "path/to/Kuya Jets IMS 2026.xlsm" [--commit] [--publish] [--by owner@email]');
  process.exit(1);
}

type Cell = ExcelJS.CellValue;
/** Cell value, using the cached result for formulas. */
function val(c: Cell): unknown {
  if (c && typeof c === "object" && !(c instanceof Date)) {
    if ("result" in c) return (c as { result?: unknown }).result ?? null;
    if ("richText" in c) return (c as ExcelJS.CellRichTextValue).richText.map((t) => t.text).join("");
    if ("text" in c) return (c as { text: string }).text;
    return null;
  }
  return c;
}
const text = (c: Cell) => {
  const v = val(c);
  return v == null ? "" : String(v).replace(/\s+/g, " ").trim();
};
const num = (c: Cell) => {
  const v = val(c);
  const n = typeof v === "number" ? v : Number(String(v ?? "").replace(/[,₱\s]/g, ""));
  return Number.isFinite(n) ? n : null;
};
/** "MOTOR TIRE" / "motor tire" → "Motor Tire"; keeps the workbook's wording. */
const titleCase = (t: string) => t.toLowerCase().replace(/(^|[\s/(-])([a-z])/g, (_m, a, b) => a + b.toUpperCase());

function sumByCode(ws: ExcelJS.Worksheet, firstRow: number, codeCol: number, qtyCol: number) {
  const m = new Map<string, number>();
  for (let r = firstRow; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const code = text(row.getCell(codeCol).value).toUpperCase();
    const qty = num(row.getCell(qtyCol).value);
    if (!code || qty == null) continue;
    m.set(code, (m.get(code) ?? 0) + qty);
  }
  return m;
}

async function main() {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(file!);
  const storage = wb.getWorksheet("STORAGE");
  const inbound = wb.getWorksheet("INBOUND");
  const outbound = wb.getWorksheet("OUTBOUND");
  if (!storage) throw new Error('The workbook has no "STORAGE" sheet.');
  const header = (storage.getRow(8).values as Cell[]).map((v) => text(v).toUpperCase());
  if (header[3] !== "ITEM CODE" || !header[4]?.startsWith("ITEM NAME")) {
    throw new Error(`STORAGE row 8 doesn't look like the expected header (got: ${header.filter(Boolean).join(", ")}).`);
  }
  const ins = inbound ? sumByCode(inbound, 10, 3, 5) : new Map<string, number>();
  const outs = outbound ? sumByCode(outbound, 9, 3, 5) : new Map<string, number>();

  type Item = { sku: string; name: string; category: string; price: number; stock: number; rawStock: number; location: string; labor: boolean };
  const items: Item[] = [];
  const skipped: string[] = [];
  const seen = new Set<string>();
  for (let r = 9; r <= storage.rowCount; r++) {
    const row = storage.getRow(r);
    const sku = text(row.getCell(3).value).toUpperCase();
    const name = text(row.getCell(4).value);
    if (!sku && !name) continue;
    if (!sku) { skipped.push(`row ${r}: "${name}" has no item code`); continue; }
    if (!SKU_RE.test(sku)) { skipped.push(`row ${r}: item code "${sku}" has characters the system doesn't allow`); continue; }
    if (seen.has(sku)) { skipped.push(`row ${r}: item code ${sku} appears twice; kept the first`); continue; }
    if (!name) { skipped.push(`row ${r}: ${sku} has no item name`); continue; }
    seen.add(sku);
    const category = titleCase(text(row.getCell(2).value)) || "Uncategorized";
    const labor = category.toLowerCase() === "labor" || sku.startsWith("LBR");
    const initial = num(row.getCell(6).value) ?? 0;
    const rawStock = Math.round(initial + (ins.get(sku) ?? 0) - (outs.get(sku) ?? 0));
    items.push({
      sku,
      name: name.slice(0, 160),
      category,
      price: Math.max(0, num(row.getCell(5).value) ?? 0),
      stock: labor ? 0 : Math.max(0, rawStock),
      rawStock,
      location: titleCase(text(row.getCell(11).value)).slice(0, 60),
      labor,
    });
  }

  const goods = items.filter((i) => !i.labor);
  const labor = items.filter((i) => i.labor);
  const toImport = INCLUDE_LABOR ? items : goods;
  const negative = goods.filter((i) => i.rawStock < 0);
  const noPrice = toImport.filter((i) => i.price === 0);

  const pool = createPool();
  const db = createDb(pool);
  try {
    const existing = new Set(
      (await db.select({ sku: s.products.sku }).from(s.products).where(inArray(s.products.sku, toImport.map((i) => i.sku)))).map((r) => r.sku),
    );
    const fresh = toImport.filter((i) => !existing.has(i.sku));
    const [{ demo }] = (await db.execute<{ demo: number }>(sql`select count(*)::int as demo from products where sku like 'DEMO-%'`)).rows;

    console.log(`\nWorkbook: ${file}`);
    console.log(`  Items found:                 ${items.length}`);
    console.log(`  Products (parts, tires…):    ${goods.length}`);
    console.log(`  Labor / service items:       ${labor.length}${INCLUDE_LABOR ? " (imported as Draft, no stock)" : " (skipped; use --include-labor to import)"}`);
    console.log(`  Categories:                  ${new Set(toImport.map((i) => i.category)).size}`);
    console.log(`  Negative stock → 0, recount: ${negative.length}`);
    console.log(`  Price missing (set to ₱0):   ${noPrice.length}${noPrice.length ? " (imported as Draft)" : ""}`);
    console.log(`  Already in the database:     ${existing.size} (skipped)`);
    console.log(`  Will be added:               ${fresh.length}, as ${PUBLISH ? "Active (on the website)" : "Draft (not on the website yet)"}`);
    console.log(`  Units in stock after import: ${fresh.reduce((a, i) => a + i.stock, 0)}`);
    if (skipped.length) console.log(`\nSkipped rows:\n  ${skipped.join("\n  ")}`);
    if (negative.length) {
      console.log(`\nFirst negative-stock items (they will show "needs recount" in Inventory):`);
      for (const i of negative.slice(0, 10)) console.log(`  ${i.sku.padEnd(12)} ${String(i.rawStock).padStart(5)}  ${i.name}`);
    }
    if (demo > 0) console.log(`\n⚠ The database still has ${demo} sample (DEMO-) products. Remove the sample data first (README, "Going live").`);

    if (!COMMIT) {
      console.log("\nDry run: nothing was changed. Add --commit to import.\n");
      return;
    }
    if (demo > 0) throw new Error("Refusing to import while sample data is loaded.");

    let userId: string | null = null;
    if (byEmail) {
      const [u] = await db.select({ id: s.users.id }).from(s.users).where(sql`${s.users.email} = ${byEmail}`);
      if (!u) throw new Error(`No admin account with email ${byEmail}.`);
      userId = u.id;
    }

    await db.transaction(async (tx) => {
      // Categories (reuse by case-insensitive name).
      const catNames = [...new Set(fresh.map((i) => i.category))];
      const cats = new Map<string, number>();
      for (const c of await tx.select({ id: s.categories.id, name: s.categories.name, slug: s.categories.slug }).from(s.categories)) cats.set(c.name.toLowerCase(), c.id);
      const usedCatSlugs = new Set((await tx.select({ slug: s.categories.slug }).from(s.categories)).map((r) => r.slug));
      for (const name of catNames) {
        if (cats.has(name.toLowerCase())) continue;
        let slug = slugify(name);
        for (let n = 2; usedCatSlugs.has(slug); n++) slug = `${slugify(name)}-${n}`;
        usedCatSlugs.add(slug);
        const [row] = await tx.insert(s.categories).values({ name, slug, sortOrder: 100 }).returning({ id: s.categories.id });
        cats.set(name.toLowerCase(), row!.id);
      }

      const usedSlugs = new Set((await tx.select({ slug: s.products.slug }).from(s.products)).map((r) => r.slug));
      const BATCH = 500;
      for (let i = 0; i < fresh.length; i += BATCH) {
        const chunk = fresh.slice(i, i + BATCH);
        const values = chunk.map((it) => {
          let slug = `${slugify(it.name)}-${slugify(it.sku)}`.slice(0, 90);
          for (let n = 2; usedSlugs.has(slug); n++) slug = `${slugify(it.name)}-${slugify(it.sku)}-${n}`.slice(0, 95);
          usedSlugs.add(slug);
          return {
            sku: it.sku,
            name: it.name,
            slug,
            categoryId: cats.get(it.category.toLowerCase())!,
            price: it.price.toFixed(2),
            stockQty: it.stock,
            storageLocation: it.location,
            status: (PUBLISH && !it.labor && it.price > 0 ? "active" : "draft") as "active" | "draft",
            needsRecount: it.rawStock < 0,
            createdBy: userId,
            updatedBy: userId,
          };
        });
        const rows = await tx.insert(s.products).values(values).returning({ id: s.products.id, sku: s.products.sku, stockQty: s.products.stockQty });
        const raw = new Map(chunk.map((c) => [c.sku, c.rawStock]));
        await tx.insert(s.stockMovements).values(
          rows.map((r) => ({
            productId: r.id,
            type: "initial" as const,
            qtyChange: r.stockQty,
            prevQty: 0,
            newQty: r.stockQty,
            reason: (raw.get(r.sku) ?? 0) < 0
              ? `Imported from IMS spreadsheet (was ${raw.get(r.sku)} there; set to 0, needs recount)`
              : "Imported from IMS spreadsheet",
            reference: "IMS 2026",
            userId,
          })),
        );
        process.stdout.write(`  imported ${Math.min(i + BATCH, fresh.length)} / ${fresh.length}\r`);
      }
      await tx.insert(s.activityLogs).values({
        userId,
        action: "product.import",
        entity: "product",
        summary: `Imported ${fresh.length} products from the IMS spreadsheet (${negative.length} need a recount)`,
      });
    });
    console.log(`\nDone. ${fresh.length} products imported.${PUBLISH ? "" : " They are Drafts: publish them from Admin → Products when ready."}\n`);
  } finally {
    await pool.end();
  }
}

main().catch((e) => {
  console.error(`\nImport failed: ${e instanceof Error ? e.message : e}\nNothing was changed.\n`);
  process.exit(1);
});
