/**
 * End-to-end tests: drives the real website and admin in Chromium and checks
 * the database afterwards.
 *
 * Needs a running server whose DATABASE_URL is a TEST database loaded with the
 * sample data, for example:
 *   export TEST_DATABASE_URL=postgres://postgres@localhost:5432/kuyajets_test
 *   DATABASE_URL=$TEST_DATABASE_URL npm run db:migrate
 *   DATABASE_URL=$TEST_DATABASE_URL npm run db:seed:dev -- --reset
 *   npm run build && DATABASE_URL=$TEST_DATABASE_URL INSECURE_COOKIES=true npx next start -p 3001 &
 *   E2E_BASE_URL=http://localhost:3001 npm run test:e2e
 *
 * Screenshots of each checked screen go to tests/e2e/screenshots/.
 */
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { test, after, before } from "node:test";
import pg from "pg";
import { chromium } from "playwright";

const BASE = process.env.E2E_BASE_URL ?? "http://localhost:3001";
const DB_URL = process.env.TEST_DATABASE_URL ?? "";
const PASSWORD = "DevPassw0rd!2026";
const SHOTS = path.resolve("tests/e2e/screenshots");
mkdirSync(SHOTS, { recursive: true });

if (!/_test\b/.test(DB_URL)) {
  console.error("Set TEST_DATABASE_URL to the test database the server uses (its name must end in _test).");
  process.exit(1);
}
const db = new pg.Pool({ connectionString: DB_URL });
const one = async (q, params = []) => (await db.query(q, params)).rows[0];

let browser;
before(async () => {
  browser = await chromium.launch();
  await db.query("delete from rate_limits"); // so repeated runs don't trip the sign-in limiter
});
after(async () => {
  await browser?.close();
  await db.end();
});

async function page(viewport = { width: 1366, height: 900 }) {
  const ctx = await browser.newContext({ viewport });
  const p = await ctx.newPage();
  p.errors = [];
  p.on("pageerror", (e) => p.errors.push(e.message));
  return p;
}
async function login(p, email) {
  await p.goto(`${BASE}/admin/login`);
  await p.fill("input[name=email]", email);
  await p.fill("input[name=password]", PASSWORD);
  await Promise.all([p.waitForURL((u) => !u.pathname.endsWith("/login")), p.click("button[type=submit]")]);
}
const shot = (p, name) => p.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: true });
const noOverflow = (p) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
const toast = (p, re) => p.getByRole("status").filter({ hasText: re }).first().waitFor({ timeout: 10000 });

/* ───────── Public website ───────── */

test("catalog search finds products and never shows cost prices", async () => {
  const p = await page();
  await p.goto(`${BASE}/products?q=brake`);
  await p.getByRole("link", { name: /brake pads/i }).first().waitFor();
  const prod = await one("select slug, cost_price from products where sku = 'DEMO-BPD-CLK'");
  await p.goto(`${BASE}/products/${prod.slug}`);
  const html = await p.content();
  assert.ok(!/cost|supplier|margin/i.test(await p.locator("main").innerText()), "no cost wording on the product page");
  assert.ok(!html.includes(`"costPrice"`) && !html.includes("cost_price"), "cost price not in the page data");
  await shot(p, "public-product");
  assert.deepEqual(p.errors, []);
});

test("unknown product returns 404", async () => {
  const p = await page();
  const r = await p.goto(`${BASE}/products/does-not-exist`);
  assert.equal(r.status(), 404);
});

test("inquiry from a product page is saved with the product and does not change stock", async () => {
  const prod = await one("select id, name, stock_qty from products where sku = 'DEMO-CHN-428'");
  const p = await page();
  await p.goto(`${BASE}/inquire?product=${prod.id}`);
  await p.getByText(prod.name).first().waitFor();
  await p.fill("input[name=name]", "E2E Tester");
  await p.fill("input[name=mobile]", "0999 000 1234");
  await p.fill("input[name=vehicle]", "Honda XRM 125");
  await p.fill("input[name=quantity]", "2");
  await p.check("input[name=consent]");
  await p.waitForTimeout(2600); // the form ignores submissions faster than a person could type
  await p.click("button[type=submit]");
  await p.getByText(/inquiry sent/i).first().waitFor({ timeout: 15000 });
  await shot(p, "public-inquiry-sent");
  const inq = await one("select i.*, c.mobile from inquiries i join customers c on c.id = i.customer_id where i.contact_name = 'E2E Tester' order by i.id desc limit 1");
  assert.ok(inq, "inquiry saved");
  assert.equal(inq.product_id, prod.id);
  assert.equal(inq.quantity, 2);
  assert.equal(inq.status, "new");
  assert.equal(inq.mobile, "+639990001234", "mobile stored in one format");
  assert.ok(inq.consent_at, "consent time recorded");
  assert.equal((await one("select stock_qty from products where id = $1", [prod.id])).stock_qty, prod.stock_qty, "stock unchanged");
});

test("inquiry form shows server-side errors and rejects spam bots silently", async () => {
  const p = await page();
  await p.goto(`${BASE}/inquire`);
  await p.fill("input[name=name]", "Bad Number");
  await p.fill("input[name=mobile]", "12345");
  await p.check("input[name=consent]");
  await p.waitForTimeout(2600);
  await p.click("button[type=submit]");
  await p.getByText(/mobile number like/i).first().waitFor();

  const before = (await one("select count(*)::int n from inquiries")).n;
  const bot = await page();
  await bot.goto(`${BASE}/inquire`);
  await bot.fill("input[name=name]", "Bot");
  await bot.fill("input[name=mobile]", "09171112222");
  await bot.check("input[name=consent]");
  await bot.evaluate(() => { document.querySelector("input[name=website]").value = "http://spam.example"; });
  await bot.click("button[type=submit]"); // instant + honeypot
  await bot.waitForTimeout(1500);
  assert.equal((await one("select count(*)::int n from inquiries")).n, before, "bot submission not saved");
});

test("public pages have SEO basics", async () => {
  const p = await page();
  await p.goto(`${BASE}/`);
  assert.ok((await p.title()).length > 10);
  assert.ok(await p.locator('meta[name="description"]').getAttribute("content"));
  assert.ok(await p.locator('meta[property="og:title"]').count());
  assert.ok(await p.locator('script[type="application/ld+json"]').count());
  const robots = await (await fetch(`${BASE}/robots.txt`)).text();
  assert.match(robots, /Disallow: \/admin/);
  const sitemap = await (await fetch(`${BASE}/sitemap.xml`)).text();
  assert.match(sitemap, /\/products\//);
});

/* ───────── Security ───────── */

test("admin pages, exports and media require sign-in", async () => {
  const p = await page();
  await p.goto(`${BASE}/admin/inventory`);
  assert.match(p.url(), /\/admin\/login/);
  const r = await fetch(`${BASE}/admin/export/products`, { redirect: "manual" });
  assert.ok([302, 303, 307, 401, 403].includes(r.status), `export blocked (got ${r.status})`);
  const h = await fetch(`${BASE}/admin`, { redirect: "manual" });
  assert.match(h.headers.get("x-robots-tag") ?? "", /noindex/);
});

test("wrong password is refused with a generic message", async () => {
  const p = await page();
  await p.goto(`${BASE}/admin/login`);
  await p.fill("input[name=email]", "owner@example.test");
  await p.fill("input[name=password]", "wrong-password-1");
  await p.click("button[type=submit]");
  await p.getByText(/don.t match an active account/i).first().waitFor();
  assert.match(p.url(), /\/admin\/login/);
});

test("staff only see what they're allowed to", async () => {
  const p = await page();
  await login(p, "staff@example.test");
  // No staff management, settings for the store, or reports.
  for (const path of ["/admin/staff", "/admin/reports", "/admin/activity"]) {
    await p.goto(`${BASE}${path}`);
    assert.ok(!p.url().endsWith(path), `${path} blocked`);
  }
  await p.goto(`${BASE}/admin/settings`);
  assert.equal(await p.getByText("Store information on the website").count(), 0);
  // No cost prices anywhere.
  const prod = await one("select id from products where sku = 'DEMO-CHN-428'");
  await p.goto(`${BASE}/admin/products/${prod.id}`);
  assert.equal(await p.getByText(/cost price|margin/i).count(), 0);
  const csv = await p.request.get(`${BASE}/admin/export/products`);
  assert.ok(!/cost/i.test(await csv.text()) || csv.status() !== 200, "CSV has no cost column for staff");
  await shot(p, "staff-product");
});

test("photo upload rejects files that aren't images", async () => {
  const p = await page();
  await login(p, "admin@example.test");
  const prod = await one("select id from products where sku = 'DEMO-CHN-428'");
  await p.goto(`${BASE}/admin/products/${prod.id}`);
  const fake = path.join(SHOTS, "not-an-image.jpg");
  writeFileSync(fake, "<?php echo 'hi'; ?>");
  await p.setInputFiles("input[name=photos]", fake);
  await p.getByRole("button", { name: /upload photos/i }).click();
  await p.getByText(/isn.t a photo|not a (valid )?image|couldn.t read/i).first().waitFor({ timeout: 15000 });
  assert.equal((await one("select count(*)::int n from product_images where product_id = $1", [prod.id])).n, 0);
});

/* ───────── Inventory ───────── */

test("stock in and stock out from the product page, with history", async () => {
  const prod = await one("select id, stock_qty, reserved_qty from products where sku = 'DEMO-PMP-FOOT'");
  const p = await page();
  await login(p, "staff@example.test");
  await p.goto(`${BASE}/admin/products/${prod.id}`);

  await p.getByRole("button", { name: "Stock in" }).first().click();
  const din = p.locator("dialog[open]");
  await din.locator("input[name=qty]").fill("6");
  await din.locator("input[name=reference]").fill("DR-E2E-1");
  await din.getByRole("button", { name: "Add to stock" }).click();
  await toast(p, /added|saved|stock/i);
  assert.equal((await one("select stock_qty from products where id = $1", [prod.id])).stock_qty, prod.stock_qty + 6);

  // Taking out more than is available is refused and nothing changes.
  await p.reload();
  await p.getByRole("button", { name: "Stock out" }).first().click();
  const dout = p.locator("dialog[open]");
  await dout.locator("input[name=qty]").evaluate((el) => el.removeAttribute("max"));
  await dout.locator("input[name=qty]").fill("999");
  await dout.locator("input[name=reason]").fill("E2E too many");
  await dout.getByRole("button", { name: /take out/i }).click();
  await dout.getByText(/only \d+/i).first().waitFor();
  assert.equal((await one("select stock_qty from products where id = $1", [prod.id])).stock_qty, prod.stock_qty + 6);

  const mv = await one("select m.*, u.email from stock_movements m join users u on u.id = m.user_id where product_id = $1 order by m.id desc limit 1", [prod.id]);
  assert.equal(mv.type, "stock_in");
  assert.equal(mv.prev_qty, prod.stock_qty);
  assert.equal(mv.new_qty, prod.stock_qty + 6);
  assert.equal(mv.reference, "DR-E2E-1");
  assert.equal(mv.email, "staff@example.test", "records who did it");
});

/* ───────── CRM ───────── */

test("inquiry: log a call, change status, then record the sale", async () => {
  const inq = await one("select id, product_id, quantity from inquiries where contact_name = 'E2E Tester' order by id desc limit 1");
  const stockBefore = (await one("select stock_qty from products where id = $1", [inq.product_id])).stock_qty;
  const p = await page();
  await login(p, "owner@example.test");
  await p.goto(`${BASE}/admin/inquiries/${inq.id}`);
  await p.fill("textarea[name=body]", "Called, customer will pick up Saturday.");
  await p.check("input[name=kind][value=contact]");
  await p.getByRole("button", { name: "Add to timeline" }).click();
  await p.getByText("Called, customer will pick up Saturday.").last().waitFor();
  assert.equal((await one("select status from inquiries where id = $1", [inq.id])).status, "contacted", "logging contact moves New → Contacted");

  await p.selectOption("select[name=status]", "waiting");
  await p.getByRole("button", { name: "Update status" }).click();
  await toast(p, /status|updated|saved/i);
  assert.equal((await one("select status from inquiries where id = $1", [inq.id])).status, "waiting");
  assert.equal((await one("select stock_qty from products where id = $1", [inq.product_id])).stock_qty, stockBefore, "status changes don't touch stock");

  await p.getByRole("link", { name: /record sale/i }).last().click();
  await p.waitForURL(/\/admin\/sales\/new/);
  await p.getByRole("button", { name: /save sale/i }).click();
  await p.waitForURL(/\/admin\/sales\/\d+/);
  await shot(p, "sale-recorded");
  const sale = await one("select s.*, (select sum(qty)::int from sale_items where sale_id = s.id) qty from sales s where inquiry_id = $1", [inq.id]);
  assert.ok(sale, "sale linked to the inquiry");
  assert.equal(sale.qty, inq.quantity);
  assert.equal((await one("select stock_qty from products where id = $1", [inq.product_id])).stock_qty, stockBefore - inq.quantity, "sale deducted stock");
  assert.equal((await one("select status from inquiries where id = $1", [inq.id])).status, "completed");
});

test("possible duplicate customers are listed for review", async () => {
  const p = await page();
  await login(p, "admin@example.test");
  await p.goto(`${BASE}/admin/customers/duplicates`);
  await p.getByText(/juan dela cruz/i).first().waitFor();
});

/* ───────── Dashboard and responsiveness ───────── */

test("every admin page loads for the owner without errors", async () => {
  const p = await page();
  await login(p, "owner@example.test");
  for (const path of ["/admin", "/admin/inventory", "/admin/products", "/admin/categories", "/admin/brands", "/admin/customers", "/admin/inquiries", "/admin/sales", "/admin/stock-history", "/admin/reports", "/admin/staff", "/admin/activity", "/admin/settings", "/admin/notifications"]) {
    const r = await p.goto(`${BASE}${path}`);
    assert.equal(r.status(), 200, path);
    assert.ok(await p.locator("h1").count(), `${path} has a heading`);
  }
  assert.deepEqual(p.errors, []);
});

test("phone-sized screens: no sideways scrolling", async () => {
  const prod = await one("select slug, id from products where status = 'active' order by id limit 1");
  const p = await page({ width: 360, height: 780 });
  for (const path of ["/", "/products", `/products/${prod.slug}`, "/inquire", "/contact", "/about", "/privacy"]) {
    await p.goto(`${BASE}${path}`);
    assert.ok(await noOverflow(p), `${path} fits a 360px screen`);
  }
  await shot(p, "mobile-privacy");
  await login(p, "staff@example.test");
  for (const path of ["/admin", "/admin/inventory", "/admin/inquiries", `/admin/products/${prod.id}`, "/admin/sales/new"]) {
    await p.goto(`${BASE}${path}`);
    assert.ok(await noOverflow(p), `${path} fits a 360px screen`);
  }
  await shot(p, "mobile-admin-new-sale");
});
