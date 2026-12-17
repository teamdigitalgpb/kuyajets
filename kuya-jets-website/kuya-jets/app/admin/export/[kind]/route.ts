import { sql } from "drizzle-orm";
import { db } from "@/db";
import { isoDay, TZ } from "@/lib/format";
import { can, type Permission } from "@/lib/permissions";
import { audit } from "@/lib/server/audit";
import { getUser } from "@/lib/server/auth";

/**
 * CSV downloads for staff. Each export checks the signed-in user's permission;
 * cost columns appear only for users who may see cost prices.
 * Cells that start with = + - @ are prefixed with ' so Excel never runs them as formulas.
 */
const cell = (v: unknown) => {
  let s = v == null ? "" : v instanceof Date ? v.toISOString() : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const toCsv = (rows: Record<string, unknown>[]) => {
  if (!rows.length) return "No rows\n";
  const head = Object.keys(rows[0]!);
  return "\uFEFF" + [head.join(","), ...rows.map((r) => head.map((h) => cell(r[h])).join(","))].join("\r\n") + "\r\n";
};
const local = (col: string) => sql.raw(`to_char(${col} at time zone '${TZ}', 'YYYY-MM-DD HH24:MI')`);

const KINDS: Record<string, Permission> = { products: "products.view", movements: "products.view", sales: "sales.view", inquiries: "inquiries.view", customers: "customers.view" };

export async function GET(req: Request, ctx: { params: Promise<{ kind: string }> }) {
  const { kind } = await ctx.params;
  const user = await getUser();
  if (!user) return new Response("Sign in first.", { status: 401 });
  const perm = KINDS[kind];
  if (!perm) return new Response("Unknown export.", { status: 404 });
  if (!can(user, perm)) return new Response("You don't have permission for this export.", { status: 403 });
  const url = new URL(req.url);
  const days = Math.min(3650, Math.max(1, Number(url.searchParams.get("days")) || 3650));
  const since = new Date(Date.now() - days * 86400_000);
  const cost = can(user, "cost.view");

  let rows: Record<string, unknown>[] = [];
  if (kind === "products") {
    rows = (await db.execute(sql`
      select p.sku, p.name, c.name category, b.name brand, p.price selling_price, ${cost ? sql`p.cost_price,` : sql``}
        p.stock_qty in_stock, p.reserved_qty reserved, p.stock_qty - p.reserved_qty available, p.low_stock_threshold, p.storage_location,
        p.status, p.needs_recount, ${local("p.updated_at")} updated
      from products p join categories c on c.id = p.category_id left join brands b on b.id = p.brand_id order by p.name`)).rows;
  } else if (kind === "movements") {
    rows = (await db.execute(sql`
      select ${local("m.created_at")} at, p.sku, p.name product, m.type, m.prev_qty before, m.qty_change change, m.new_qty after, m.reason, m.reference, u.name staff
      from stock_movements m join products p on p.id = m.product_id left join users u on u.id = m.user_id
      where m.created_at >= ${since} order by m.created_at desc limit 100000`)).rows;
  } else if (kind === "sales") {
    rows = (await db.execute(sql`
      select s.ref_no, ${local("s.sold_at")} sold_at, s.status, s.payment_method, s.customer_name, si.sku, si.name item, si.qty, si.unit_price, ${cost ? sql`si.unit_cost,` : sql``}
        si.line_total, s.discount sale_discount, s.total sale_total, u.name staff
      from sales s join sale_items si on si.sale_id = s.id left join users u on u.id = s.user_id
      where s.sold_at >= ${since} order by s.sold_at desc`)).rows;
  } else if (kind === "inquiries") {
    rows = (await db.execute(sql`
      select 'INQ-' || lpad(i.id::text, 5, '0') ref, ${local("i.created_at")} received, i.status, i.source, i.contact_name, i.contact_mobile, i.contact_email,
        i.product_sku, i.product_name, i.quantity, i.vehicle, i.message, i.outcome, u.name assigned_to
      from inquiries i left join users u on u.id = i.assigned_to where i.created_at >= ${since} order by i.created_at desc`)).rows;
  } else if (kind === "customers") {
    rows = (await db.execute(sql`
      select c.id, c.name, c.mobile, c.email, ${local("c.created_at")} since,
        (select count(*) from inquiries i where i.customer_id = c.id) inquiries,
        (select coalesce(sum(total),0) from sales s where s.customer_id = c.id and s.status='completed') purchases
      from customers c where c.merged_into_id is null order by c.name`)).rows;
  }
  await audit({ userId: user.id, action: "export", entity: "export", entityId: kind, summary: `Downloaded ${kind} CSV (${rows.length} rows)` });
  return new Response(toCsv(rows), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="kuyajets-${kind}-${isoDay()}.csv"`,
      "cache-control": "no-store",
    },
  });
}
