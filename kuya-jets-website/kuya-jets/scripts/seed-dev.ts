/**
 * DEVELOPMENT SAMPLE DATA — never run this against the live database.
 *
 *   npm run db:seed:dev            (refuses if real products already exist)
 *   npm run db:seed:dev -- --reset (wipes ALL data first; development only)
 *
 * Creates sample categories, brands, products with stock history, customers,
 * inquiries and sales, plus three logins (owner / admin / staff) so every
 * screen has something to show. It also turns on the "sample data" banner.
 * Products, prices and quantities here are invented, not the store's.
 */
import "./env";
import { sql } from "drizzle-orm";
import { createDb, createPool } from "../db/client";
import * as s from "../db/schema";
import { hashPassword } from "../lib/server/password";
import { slugify } from "../lib/slug";

if (process.env.NODE_ENV === "production" && !process.argv.includes("--i-know-this-is-not-production")) {
  console.error("Refusing to seed sample data with NODE_ENV=production.");
  process.exit(1);
}

const pool = createPool();
const db = createDb(pool);
const reset = process.argv.includes("--reset");

const DEV_PASSWORD = "DevPassw0rd!2026";

const CATEGORIES: [string, string][] = [
  ["Motorcycle Parts", "Chains, sprockets, brakes, cables and body parts"],
  ["Car Parts", "Filters, belts, brake pads and wipers for cars"],
  ["Engine Components", "Pistons, gaskets, valves, bearings and seals"],
  ["Batteries", "Motorcycle and car batteries"],
  ["Tires and Wheels", "Motorcycle and car tires, tubes and rims"],
  ["Lubricants and Oils", "Engine oil, gear oil, brake fluid and coolant"],
  ["Electrical Components", "Bulbs, CDI units, regulators, switches and wiring"],
  ["Accessories", "Helmets, mirrors, lights, covers and gear"],
  ["Tools and Equipment", "Hand tools, pumps and workshop equipment"],
];

type P = [sku: string, name: string, cat: number, brand: string, price: number, cost: number, qty: number, opts?: { featured?: boolean; threshold?: number; desc?: string; specs?: [string, string][]; fits?: [string, string, number?, number?][]; loc?: string }];

const PRODUCTS: P[] = [
  ["DEMO-CHN-428", "Drive chain 428H × 120 links", 0, "DID", 890, 620, 10, { featured: true, desc: "Heavy-duty chain for 110–155cc bikes. Comes with a clip master link.", specs: [["Pitch", "428"], ["Links", "120"]], fits: [["Honda", "XRM 125"], ["Yamaha", "Sniper 150"], ["Suzuki", "Raider 150"]] }],
  ["DEMO-SPR-1442", "Sprocket set 14T / 42T", 0, "Osaki", 750, 480, 5, { fits: [["Honda", "XRM 125"], ["Honda", "Wave 125"]] }],
  ["DEMO-BPD-CLK", "Front brake pads, disc", 0, "Brembo", 680, 410, 2, { featured: true, desc: "Sintered pads for disc brakes on most scooters.", fits: [["Honda", "Click 125i", 2018, 2024], ["Honda", "Beat Fi"]] }],
  ["DEMO-THC-MIO", "Throttle cable, Mio-i 125", 0, "MEP", 150, 70, 0, { fits: [["Yamaha", "Mio-i 125"]] }],
  ["DEMO-OFL-VIOS", "Oil filter, Toyota Vios", 1, "Denso", 380, 240, 12, { fits: [["Toyota", "Vios", 2013, 2023]] }],
  ["DEMO-WPR-18", "Wiper blade 18 in.", 1, "Bosch", 450, 290, 6],
  ["DEMO-PSK-125", "Piston kit 52.4 mm, standard", 2, "Osaki", 1250, 820, 4, { fits: [["Honda", "XRM 125"]], specs: [["Bore", "52.4 mm"], ["Size", "Standard"]] }],
  ["DEMO-GSK-TMX", "Top gasket set, TMX 155", 2, "Suntal", 220, 110, 15, { fits: [["Honda", "TMX 155"]] }],
  ["DEMO-BRG-6301", "Wheel bearing 6301-2RS", 2, "NSK", 180, 95, 30, { specs: [["Size", "12 × 37 × 12 mm"]] }],
  ["DEMO-BAT-MF5L", "Motorcycle battery YTX5L, maintenance-free", 3, "Motolite", 1350, 980, 3, { featured: true, threshold: 2, specs: [["Voltage", "12 V"], ["Capacity", "4 Ah"]] }],
  ["DEMO-BAT-NS60", "Car battery NS60, maintenance-free", 3, "Motolite", 5200, 4100, 1, { threshold: 2 }],
  ["DEMO-TIR-8090-17", "Motorcycle tire 80/90-17 tubeless", 4, "IRC", 1450, 1050, 12, { featured: true, desc: "Everyday rear tire for underbones and small sport bikes.", specs: [["Size", "80/90-17"], ["Type", "Tubeless"]] }],
  ["DEMO-TIR-9080-14", "Scooter tire 90/80-14 tubeless", 4, "Michelin", 1980, 1500, 6, { fits: [["Honda", "Click 125i"], ["Yamaha", "Mio i 125"]] }],
  ["DEMO-TIR-18565R15", "Car tire 185/65 R15", 4, "Bridgestone", 4250, 3400, 8, { featured: true }],
  ["DEMO-TUB-275-17", "Inner tube 2.50/2.75-17", 4, "IRC", 260, 160, 2],
  ["DEMO-OIL-4T-1L", "4T engine oil 10W-40, 1 L", 5, "Castrol", 330, 245, 40, { featured: true, threshold: 10 }],
  ["DEMO-OIL-SCT-800", "Scooter oil 10W-30, 800 ml", 5, "Shell", 285, 210, 25, { threshold: 10 }],
  ["DEMO-GOL-120", "Gear oil for scooters, 120 ml", 5, "Yamalube", 95, 60, 18],
  ["DEMO-CDI-XRM", "CDI unit, XRM 110", 6, "MEP", 650, 380, 3, { fits: [["Honda", "XRM 110"]] }],
  ["DEMO-REG-MIO", "Voltage regulator, Mio", 6, "MEP", 480, 290, 0, { fits: [["Yamaha", "Mio Sporty"]] }],
  ["DEMO-LED-H4", "LED headlight bulb H4", 6, "Philips", 890, 560, 9],
  ["DEMO-HLM-FF", "Full-face helmet, ICC certified", 7, "Spyder", 3450, 2600, 5, { featured: true, desc: "Full-face helmet with clear visor. Sizes M–XL. Try one on in store." }],
  ["DEMO-MIR-BAR", "Bar-end mirrors, pair", 7, "Rizoma style", 950, 520, 3],
  ["DEMO-SCV-UNI", "Seat cover, universal scooter", 7, "Daytona", 350, 180, 7],
  ["DEMO-TLS-SOCK", "Socket wrench set, 24 pcs", 8, "Stanley", 1850, 1350, 2],
  ["DEMO-PMP-FOOT", "Foot pump with gauge", 8, "Bosny", 690, 430, 4],
];

const CUSTOMERS: [string, string, string | null][] = [
  ["Juan Dela Cruz", "+639171234567", "juan.sample@example.com"],
  ["Maria Santos", "+639181112222", null],
  ["Pedro Reyes", "+639209998888", "pedro.sample@example.com"],
  ["Ana Villanueva", "+639271231234", null],
  ["juan dela cruz", "+639990001111", null], // same name, different number → shows under "Possible duplicates"
];

async function main() {
  const [{ n }] = (await db.execute<{ n: number }>(sql`select count(*)::int n from products where sku not like 'DEMO-%'`)).rows as { n: number }[];
  if (n > 0 && !reset) {
    console.error(`This database already has ${n} real products. Not adding sample data. (Use --reset only on a development database.)`);
    process.exit(1);
  }
  if (reset) {
    await db.execute(sql`truncate users, sessions, categories, brands, products, product_images, vehicle_compatibility,
      stock_movements, customers, inquiries, inquiry_notes, follow_ups, sales, sale_items, notifications, activity_logs,
      settings, rate_limits restart identity cascade`);
    console.log("Wiped all data.");
  }

  const pw = await hashPassword(DEV_PASSWORD);
  const users = await db
    .insert(s.users)
    .values([
      { name: "Sample Owner", email: "owner@example.test", passwordHash: pw, role: "owner" },
      { name: "Sample Admin", email: "admin@example.test", passwordHash: pw, role: "admin" },
      { name: "Sample Staff", email: "staff@example.test", passwordHash: pw, role: "staff", permissions: ["stock.move", "sales.record", "sales.view"] },
    ])
    .onConflictDoNothing()
    .returning();
  const owner = users[0]!;
  const staff = users[2]!;

  const cats = await db
    .insert(s.categories)
    .values(CATEGORIES.map(([name, description], i) => ({ name, description, slug: slugify(name), sortOrder: i })))
    .returning();
  const brandNames = [...new Set(PRODUCTS.map((p) => p[3]))];
  const brands = await db.insert(s.brands).values(brandNames.map((name) => ({ name, slug: slugify(name) }))).returning();
  const brandId = (n: string) => brands.find((b) => b.name === n)!.id;

  for (const [sku, name, cat, brand, price, cost, qty, o = {}] of PRODUCTS) {
    const [p] = await db
      .insert(s.products)
      .values({
        sku,
        name,
        slug: slugify(`${name}-${sku}`),
        categoryId: cats[cat]!.id,
        brandId: brandId(brand),
        description: o.desc ?? "",
        specs: (o.specs ?? []).map(([label, value]) => ({ label, value })),
        price: price.toFixed(2),
        costPrice: cost.toFixed(2),
        stockQty: qty,
        lowStockThreshold: o.threshold ?? null,
        storageLocation: `Shelf ${1 + (sku.length % 9)}`,
        featured: o.featured ?? false,
        createdBy: owner.id,
      })
      .returning();
    if (qty > 0) {
      await db.insert(s.stockMovements).values({
        productId: p!.id, type: "initial", qtyChange: qty, prevQty: 0, newQty: qty, reason: "Opening stock (sample data)", userId: owner.id,
        createdAt: new Date(Date.now() - 30 * 86400_000),
      });
    }
    if (o.fits?.length) {
      await db.insert(s.vehicleCompat).values(
        o.fits.map(([make, model, yearFrom, yearTo]) => ({ productId: p!.id, make, model, yearFrom, yearTo, vehicleType: make === "Toyota" ? ("car" as const) : ("motorcycle" as const) })),
      );
    }
  }

  const custs = await db.insert(s.customers).values(CUSTOMERS.map(([name, mobile, email]) => ({ name, mobile, email }))).returning();
  const prods = await db.select().from(s.products);
  const bySku = (k: string) => prods.find((p) => p.sku === k)!;

  const statuses = ["new", "new", "contacted", "waiting", "completed", "cancelled"] as const;
  for (let i = 0; i < 14; i++) {
    const c = custs[i % custs.length]!;
    const p = prods[(i * 7) % prods.length]!;
    const created = new Date(Date.now() - (13 - i) * 86400_000 * 0.9);
    const status = statuses[i % statuses.length]!;
    const [inq] = await db
      .insert(s.inquiries)
      .values({
        customerId: c.id, productId: p.id, productName: p.name, productSku: p.sku, productPrice: p.price,
        contactName: c.name, contactMobile: c.mobile, contactEmail: c.email,
        vehicle: ["Honda Click 125i", "Yamaha Mio i 125", "Toyota Vios 2016", ""][i % 4]!, quantity: 1 + (i % 3),
        message: "Sample inquiry: is this available? (sample data)", status, source: i % 4 === 3 ? "facebook" : "website",
        assignedTo: i % 2 ? staff.id : null, consentAt: created, createdAt: created, updatedAt: created,
        closedAt: status === "completed" || status === "cancelled" ? created : null,
      })
      .returning();
    await db.insert(s.inquiryNotes).values({ inquiryId: inq!.id, kind: "system", body: "Received from the website (sample data).", createdAt: created });
    if (status === "contacted") {
      await db.insert(s.followUps).values({ inquiryId: inq!.id, customerId: c.id, dueAt: new Date(Date.now() + (i % 2 ? -1 : 2) * 86400_000), note: "Call back about price", assignedTo: staff.id, createdBy: owner.id });
    }
  }

  // A few sales, deducting stock with matching movements, so reports have data.
  const sold: [string, number][] = [["DEMO-OIL-4T-1L", 3], ["DEMO-TIR-8090-17", 1], ["DEMO-BPD-CLK", 1], ["DEMO-OIL-SCT-800", 2], ["DEMO-BRG-6301", 4]];
  let ref = 1;
  for (const [i, [sku, qty]] of sold.entries()) {
    const p = bySku(sku);
    const when = new Date(Date.now() - (5 - i) * 86400_000);
    const total = (Number(p.price) * qty).toFixed(2);
    const [sale] = await db
      .insert(s.sales)
      .values({ refNo: `S-2026-SAMPLE${ref++}`, soldAt: when, userId: staff.id, customerId: custs[i % 3]!.id, customerName: custs[i % 3]!.name, subtotal: total, total, notes: "Sample data" })
      .returning();
    await db.insert(s.saleItems).values({ saleId: sale!.id, productId: p.id, sku: p.sku, name: p.name, qty, unitPrice: p.price, unitCost: p.costPrice, lineTotal: total });
    const [cur] = await db.select({ q: s.products.stockQty }).from(s.products).where(sql`id = ${p.id}`);
    await db.update(s.products).set({ stockQty: cur!.q - qty }).where(sql`id = ${p.id}`);
    await db.insert(s.stockMovements).values({ productId: p.id, type: "sale", qtyChange: -qty, prevQty: cur!.q, newQty: cur!.q - qty, reason: "Sold in store", reference: sale!.refNo, saleId: sale!.id, userId: staff.id, createdAt: when });
  }

  await db.insert(s.settings).values({ key: "flags", value: { demoData: true } }).onConflictDoUpdate({ target: s.settings.key, set: { value: { demoData: true } } });

  console.log(`Sample data added: ${PRODUCTS.length} products, ${custs.length} customers, 14 inquiries, ${sold.length} sales.`);
  console.log(`Sample logins (development only), password "${DEV_PASSWORD}":`);
  console.log("  owner@example.test (Owner), admin@example.test (Administrator), staff@example.test (Staff)");
}

try {
  await main();
} finally {
  await pool.end();
}
