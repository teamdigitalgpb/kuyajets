/**
 * Kuya Jet's database schema (PostgreSQL, via Drizzle ORM).
 *
 * The public website and the admin dashboard both read from these tables:
 * the database is the single source of truth for products and stock.
 *
 * Money is stored as numeric(12,2) and handled as strings in JS to avoid
 * floating point drift. Stock quantities are integers guarded by CHECK
 * constraints so they can never go negative, even if application code has a bug.
 *
 * After changing this file run `npm run db:generate` to create a migration.
 */
import { relations, sql } from "drizzle-orm";
import {
  bigserial,
  boolean,
  check,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

/* ───────────── Users, roles, sessions ───────────── */

export const userRole = pgEnum("user_role", ["owner", "admin", "staff"]);

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    email: text("email").notNull(), // stored lower-case
    passwordHash: text("password_hash").notNull(),
    role: userRole("role").notNull().default("staff"),
    /** Extra permissions granted to a Staff user (see lib/permissions.ts). Ignored for owner/admin. */
    permissions: text("permissions").array().notNull().default(sql`'{}'::text[]`),
    /** Per-user notification preferences, see lib/notifications.ts. */
    notifyPrefs: jsonb("notify_prefs").$type<NotifyPrefs>().notNull().default({}),
    active: boolean("active").notNull().default(true),
    mustChangePassword: boolean("must_change_password").notNull().default(false),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [uniqueIndex("users_email_uq").on(t.email)],
);

export type NotifyPrefs = Partial<
  Record<"new_inquiry" | "low_stock" | "out_of_stock" | "follow_up_due", { app?: boolean; email?: boolean }>
>;

export const sessions = pgTable(
  "sessions",
  {
    /** SHA-256 of the cookie token. The raw token is never stored. */
    id: text("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ip: text("ip"),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("sessions_user_idx").on(t.userId), index("sessions_expires_idx").on(t.expiresAt)],
);

/* ───────────── Catalog ───────────── */

export const categories = pgTable(
  "categories",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    description: text("description").notNull().default(""),
    sortOrder: integer("sort_order").notNull().default(0),
    active: boolean("active").notNull().default(true),
    ...timestamps,
  },
  (t) => [uniqueIndex("categories_slug_uq").on(t.slug), uniqueIndex("categories_name_uq").on(sql`lower(${t.name})`)],
);

export const brands = pgTable(
  "brands",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    active: boolean("active").notNull().default(true),
    ...timestamps,
  },
  (t) => [uniqueIndex("brands_slug_uq").on(t.slug), uniqueIndex("brands_name_uq").on(sql`lower(${t.name})`)],
);

export const productStatus = pgEnum("product_status", ["active", "draft", "archived"]);

export type Spec = { label: string; value: string };

export const products = pgTable(
  "products",
  {
    id: serial("id").primaryKey(),
    sku: text("sku").notNull(), // stored upper-case, unique
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    categoryId: integer("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "restrict" }),
    brandId: integer("brand_id").references(() => brands.id, { onDelete: "set null" }),
    description: text("description").notNull().default(""),
    specs: jsonb("specs").$type<Spec[]>().notNull().default([]),
    price: numeric("price", { precision: 12, scale: 2 }).notNull(),
    /** Supplier cost. Admin-only: never selected by public queries. */
    costPrice: numeric("cost_price", { precision: 12, scale: 2 }),
    /** Units physically in the store. Changed only through lib/server/stock.ts. */
    stockQty: integer("stock_qty").notNull().default(0),
    /** Units held for customers (reservations). Available = stock - reserved. */
    reservedQty: integer("reserved_qty").notNull().default(0),
    /** Null = use the store-wide default from settings. */
    lowStockThreshold: integer("low_stock_threshold"),
    storageLocation: text("storage_location").notNull().default(""),
    status: productStatus("status").notNull().default("active"),
    featured: boolean("featured").notNull().default(false),
    /** Set when imported stock looked wrong (e.g. negative in the old spreadsheet). */
    needsRecount: boolean("needs_recount").notNull().default(false),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("products_sku_uq").on(t.sku),
    uniqueIndex("products_slug_uq").on(t.slug),
    index("products_category_idx").on(t.categoryId),
    index("products_brand_idx").on(t.brandId),
    index("products_status_idx").on(t.status),
    index("products_name_trgm").using("gin", sql`${t.name} gin_trgm_ops`),
    index("products_sku_trgm").using("gin", sql`${t.sku} gin_trgm_ops`),
    check("products_stock_nonneg", sql`${t.stockQty} >= 0`),
    check("products_reserved_nonneg", sql`${t.reservedQty} >= 0`),
    check("products_reserved_le_stock", sql`${t.reservedQty} <= ${t.stockQty}`),
    check("products_price_nonneg", sql`${t.price} >= 0`),
    check("products_cost_nonneg", sql`${t.costPrice} is null or ${t.costPrice} >= 0`),
    check("products_threshold_nonneg", sql`${t.lowStockThreshold} is null or ${t.lowStockThreshold} >= 0`),
  ],
);

export const productImages = pgTable(
  "product_images",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    /** Storage key, e.g. products/12/ab12cd.webp. Turned into a URL by lib/server/storage.ts. */
    key: text("key").notNull(),
    thumbKey: text("thumb_key").notNull(),
    alt: text("alt").notNull().default(""),
    width: integer("width"),
    height: integer("height"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("product_images_product_idx").on(t.productId, t.sortOrder)],
);

export const vehicleType = pgEnum("vehicle_type", ["motorcycle", "car", "universal"]);

export const vehicleCompat = pgTable(
  "vehicle_compatibility",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    vehicleType: vehicleType("vehicle_type").notNull().default("motorcycle"),
    make: text("make").notNull().default(""),
    model: text("model").notNull(),
    yearFrom: integer("year_from"),
    yearTo: integer("year_to"),
    notes: text("notes").notNull().default(""),
  },
  (t) => [
    index("vehicle_compat_product_idx").on(t.productId),
    index("vehicle_compat_model_trgm").using("gin", sql`${t.model} gin_trgm_ops`),
  ],
);

/* ───────────── Stock movements ───────────── */

export const movementType = pgEnum("movement_type", [
  "initial",
  "stock_in",
  "stock_out",
  "adjustment",
  "sale",
  "sale_void",
  "reserve",
  "release",
]);

export const stockMovements = pgTable(
  "stock_movements",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    type: movementType("type").notNull(),
    /** Signed change to stock_qty (reserve/release record the reserved change; stock is unchanged). */
    qtyChange: integer("qty_change").notNull(),
    prevQty: integer("prev_qty").notNull(),
    newQty: integer("new_qty").notNull(),
    reason: text("reason").notNull().default(""),
    /** Free-text reference: supplier invoice, sale ref no, inquiry ref. */
    reference: text("reference").notNull().default(""),
    saleId: integer("sale_id").references(() => sales.id, { onDelete: "set null" }),
    inquiryId: integer("inquiry_id").references(() => inquiries.id, { onDelete: "set null" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("stock_movements_product_idx").on(t.productId, t.createdAt),
    index("stock_movements_created_idx").on(t.createdAt),
    index("stock_movements_type_idx").on(t.type),
  ],
);

/* ───────────── CRM ───────────── */

export const customers = pgTable(
  "customers",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    /** Normalised to +63XXXXXXXXXX when it is a PH mobile number. */
    mobile: text("mobile"),
    email: text("email"), // lower-case
    notes: text("notes").notNull().default(""),
    /** Set when this record was merged into another one. */
    mergedIntoId: integer("merged_into_id"),
    ...timestamps,
  },
  (t) => [
    index("customers_mobile_idx").on(t.mobile),
    index("customers_email_idx").on(t.email),
    index("customers_name_trgm").using("gin", sql`${t.name} gin_trgm_ops`),
  ],
);

export const inquiryStatus = pgEnum("inquiry_status", [
  "new",
  "contacted",
  "waiting",
  "reserved",
  "completed",
  "cancelled",
]);

export const inquirySource = pgEnum("inquiry_source", ["website", "phone", "walk_in", "facebook", "other"]);

export const inquiries = pgTable(
  "inquiries",
  {
    id: serial("id").primaryKey(),
    customerId: integer("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "restrict" }),
    productId: integer("product_id").references(() => products.id, { onDelete: "set null" }),
    /** Snapshot of the product at the time of the inquiry, so history stays readable. */
    productName: text("product_name"),
    productSku: text("product_sku"),
    productPrice: numeric("product_price", { precision: 12, scale: 2 }),
    /** What the customer typed (name, mobile, email) on this inquiry, kept even if the customer record changes. */
    contactName: text("contact_name").notNull(),
    contactMobile: text("contact_mobile"),
    contactEmail: text("contact_email"),
    vehicle: text("vehicle").notNull().default(""),
    quantity: integer("quantity").notNull().default(1),
    message: text("message").notNull().default(""),
    status: inquiryStatus("status").notNull().default("new"),
    source: inquirySource("source").notNull().default("website"),
    assignedTo: uuid("assigned_to").references(() => users.id, { onDelete: "set null" }),
    outcome: text("outcome").notNull().default(""),
    /** Units held for this inquiry (when status is "reserved" and staff chose to hold stock). */
    reservedQty: integer("reserved_qty").notNull().default(0),
    consentAt: timestamp("consent_at", { withTimezone: true }),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index("inquiries_status_idx").on(t.status, t.createdAt),
    index("inquiries_customer_idx").on(t.customerId),
    index("inquiries_product_idx").on(t.productId),
    index("inquiries_assigned_idx").on(t.assignedTo),
    index("inquiries_created_idx").on(t.createdAt),
    check("inquiries_qty_pos", sql`${t.quantity} > 0`),
    check("inquiries_reserved_nonneg", sql`${t.reservedQty} >= 0`),
  ],
);

export const noteKind = pgEnum("note_kind", ["note", "status", "contact", "system"]);

export const inquiryNotes = pgTable(
  "inquiry_notes",
  {
    id: serial("id").primaryKey(),
    inquiryId: integer("inquiry_id")
      .notNull()
      .references(() => inquiries.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    kind: noteKind("kind").notNull().default("note"),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("inquiry_notes_inquiry_idx").on(t.inquiryId, t.createdAt)],
);

export const followUps = pgTable(
  "follow_ups",
  {
    id: serial("id").primaryKey(),
    inquiryId: integer("inquiry_id").references(() => inquiries.id, { onDelete: "cascade" }),
    customerId: integer("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "cascade" }),
    dueAt: timestamp("due_at", { withTimezone: true }).notNull(),
    note: text("note").notNull().default(""),
    assignedTo: uuid("assigned_to").references(() => users.id, { onDelete: "set null" }),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    completedBy: uuid("completed_by").references(() => users.id, { onDelete: "set null" }),
    /** When the "follow-up due" notification was sent, so it is sent once. */
    notifiedAt: timestamp("notified_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("follow_ups_due_idx").on(t.completedAt, t.dueAt), index("follow_ups_inquiry_idx").on(t.inquiryId)],
);

/* ───────────── Sales ───────────── */

export const saleStatus = pgEnum("sale_status", ["completed", "void"]);

export const sales = pgTable(
  "sales",
  {
    id: serial("id").primaryKey(),
    /** Receipt / reference number. Auto-generated, or the POS receipt number typed in. */
    refNo: text("ref_no").notNull(),
    soldAt: timestamp("sold_at", { withTimezone: true }).notNull().defaultNow(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    customerId: integer("customer_id").references(() => customers.id, { onDelete: "set null" }),
    customerName: text("customer_name").notNull().default(""),
    inquiryId: integer("inquiry_id").references(() => inquiries.id, { onDelete: "set null" }),
    subtotal: numeric("subtotal", { precision: 12, scale: 2 }).notNull(),
    discount: numeric("discount", { precision: 12, scale: 2 }).notNull().default("0"),
    total: numeric("total", { precision: 12, scale: 2 }).notNull(),
    paymentMethod: text("payment_method").notNull().default("cash"),
    notes: text("notes").notNull().default(""),
    status: saleStatus("status").notNull().default("completed"),
    voidedAt: timestamp("voided_at", { withTimezone: true }),
    voidedBy: uuid("voided_by").references(() => users.id, { onDelete: "set null" }),
    voidReason: text("void_reason"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("sales_ref_uq").on(t.refNo),
    index("sales_sold_at_idx").on(t.soldAt),
    index("sales_customer_idx").on(t.customerId),
    check("sales_discount_nonneg", sql`${t.discount} >= 0`),
    check("sales_total_nonneg", sql`${t.total} >= 0`),
  ],
);

export const saleItems = pgTable(
  "sale_items",
  {
    id: serial("id").primaryKey(),
    saleId: integer("sale_id")
      .notNull()
      .references(() => sales.id, { onDelete: "cascade" }),
    productId: integer("product_id").references(() => products.id, { onDelete: "set null" }),
    sku: text("sku").notNull(),
    name: text("name").notNull(),
    qty: integer("qty").notNull(),
    unitPrice: numeric("unit_price", { precision: 12, scale: 2 }).notNull(),
    unitCost: numeric("unit_cost", { precision: 12, scale: 2 }),
    lineTotal: numeric("line_total", { precision: 12, scale: 2 }).notNull(),
  },
  (t) => [
    index("sale_items_sale_idx").on(t.saleId),
    index("sale_items_product_idx").on(t.productId),
    check("sale_items_qty_pos", sql`${t.qty} > 0`),
  ],
);

/* ───────────── Notifications, audit, settings, rate limits ───────────── */

export const notificationType = pgEnum("notification_type", [
  "new_inquiry",
  "low_stock",
  "out_of_stock",
  "follow_up_due",
]);

export const notifications = pgTable(
  "notifications",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: notificationType("type").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull().default(""),
    link: text("link").notNull().default(""),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("notifications_user_idx").on(t.userId, t.readAt, t.createdAt)],
);

export const activityLogs = pgTable(
  "activity_logs",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    action: text("action").notNull(), // e.g. product.update
    entity: text("entity").notNull(), // e.g. product
    entityId: text("entity_id"),
    summary: text("summary").notNull().default(""),
    details: jsonb("details"),
    ip: text("ip"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("activity_logs_created_idx").on(t.createdAt), index("activity_logs_entity_idx").on(t.entity, t.entityId)],
);

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
});

export const rateLimits = pgTable(
  "rate_limits",
  {
    key: text("key").notNull(),
    windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
    count: integer("count").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.key, t.windowStart] })],
);

/* ───────────── Relations (for relational queries) ───────────── */

export const productsRelations = relations(products, ({ one, many }) => ({
  category: one(categories, { fields: [products.categoryId], references: [categories.id] }),
  brand: one(brands, { fields: [products.brandId], references: [brands.id] }),
  images: many(productImages),
  compat: many(vehicleCompat),
}));
export const productImagesRelations = relations(productImages, ({ one }) => ({
  product: one(products, { fields: [productImages.productId], references: [products.id] }),
}));
export const vehicleCompatRelations = relations(vehicleCompat, ({ one }) => ({
  product: one(products, { fields: [vehicleCompat.productId], references: [products.id] }),
}));
export const categoriesRelations = relations(categories, ({ many }) => ({ products: many(products) }));
export const brandsRelations = relations(brands, ({ many }) => ({ products: many(products) }));
export const salesRelations = relations(sales, ({ many, one }) => ({
  items: many(saleItems),
  user: one(users, { fields: [sales.userId], references: [users.id] }),
  customer: one(customers, { fields: [sales.customerId], references: [customers.id] }),
}));
export const saleItemsRelations = relations(saleItems, ({ one }) => ({
  sale: one(sales, { fields: [saleItems.saleId], references: [sales.id] }),
}));
