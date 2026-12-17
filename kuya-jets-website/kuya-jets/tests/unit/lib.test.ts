import assert from "node:assert/strict";
import { test } from "node:test";
import { displayPhone, normalizePhone, waNumber } from "../../lib/phone";
import { can, permissionsFor } from "../../lib/permissions";
import { stockStatus } from "../../lib/stock-status";
import { parseManilaLocal, peso } from "../../lib/format";
import { inquirySchema } from "../../lib/validation/inquiry";
import { parseSpecs, productSchema, SKU_RE } from "../../lib/validation/admin";
import { slugify } from "../../lib/slug";

test("PH mobile numbers in any common format become the same value", () => {
  for (const v of ["0917 123 4567", "+63 917-123-4567", "639171234567", "9171234567"]) assert.equal(normalizePhone(v), "+639171234567");
  assert.equal(displayPhone("+639171234567"), "0917 123 4567");
  assert.equal(waNumber("0917 123 4567"), "639171234567");
  assert.equal(normalizePhone(""), null);
  assert.equal(normalizePhone("12"), null);
});

test("roles: owner everything, admin all but staff, staff only base + granted", () => {
  assert.ok(can({ role: "owner", permissions: [] }, "staff.manage"));
  assert.ok(!can({ role: "admin", permissions: [] }, "staff.manage"));
  assert.ok(can({ role: "admin", permissions: [] }, "cost.view"));
  const staff = { role: "staff" as const, permissions: ["sales.record"] };
  assert.ok(can(staff, "sales.record"));
  assert.ok(!can(staff, "cost.view"));
  assert.ok(!can(staff, "settings.manage"));
  // A staff member can't be granted owner-only powers even if the database says so.
  assert.ok(!permissionsFor("staff", ["staff.manage", "cost.view", "settings.manage"]).has("staff.manage"));
  assert.ok(!can(null, "dashboard.view"));
});

test("stock status uses available units and the threshold", () => {
  assert.equal(stockStatus(0, 3), "out");
  assert.equal(stockStatus(3, 3), "low");
  assert.equal(stockStatus(4, 3), "in");
  assert.equal(stockStatus(10, 3, false), "unavailable");
});

test("formatting", () => {
  assert.match(peso(1550), /₱1,550/);
  assert.equal(parseManilaLocal("2026-12-17T08:00")?.toISOString(), "2026-12-17T00:00:00.000Z");
  assert.equal(slugify("Bearing 6203 & Seal / KOYO"), "bearing-6203-and-seal-koyo");
});

test("inquiry form validation", () => {
  const ok = inquirySchema.safeParse({ name: "Ana", mobile: "0917 123 4567", email: "", vehicle: "", quantity: "2", message: "", consent: "on" });
  assert.ok(ok.success);
  assert.equal(ok.data!.mobile, "+639171234567");
  const noContact = inquirySchema.safeParse({ name: "Ana", mobile: "", email: "", vehicle: "", quantity: "1", message: "", consent: "on" });
  assert.ok(!noContact.success);
  const noConsent = inquirySchema.safeParse({ name: "Ana", mobile: "09171234567", email: "", vehicle: "", quantity: "1", message: "" });
  assert.ok(!noConsent.success);
  const badQty = inquirySchema.safeParse({ name: "Ana", mobile: "09171234567", email: "", vehicle: "", quantity: "-1", message: "", consent: "on" });
  assert.ok(!badQty.success);
  const script = inquirySchema.safeParse({ name: "<script>alert(1)</script>", mobile: "09171234567", email: "", vehicle: "", quantity: "1", message: "x".repeat(2000), consent: "on" });
  assert.ok(!script.success, "over-long message rejected");
});

test("product validation: SKU format, prices", () => {
  assert.ok(SKU_RE.test("TUB14.1"));
  assert.ok(!SKU_RE.test("HAS SPACE"));
  const base = { name: "Bearing 6203", sku: "bea-01", categoryId: "1", brandId: "", description: "", specs: "", price: "150", costPrice: "", lowStockThreshold: "", storageLocation: "", status: "active" };
  const r = productSchema.safeParse(base);
  assert.ok(r.success, JSON.stringify(r.error?.issues));
  assert.equal(r.data!.sku, "BEA-01");
  assert.ok(!productSchema.safeParse({ ...base, price: "-5" }).success);
  assert.deepEqual(parseSpecs("Size: 80/90-17\n\nPly: 4\nGenuine part"), [{ label: "Size", value: "80/90-17" }, { label: "Ply", value: "4" }, { label: "Genuine part", value: "" }]);
});
