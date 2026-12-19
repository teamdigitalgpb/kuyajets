import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { isoDay, TZ } from "@/lib/format";

/** Day buckets in Manila time: ["2026-12-01", …] ending today. */
export function lastDays(n: number) {
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) out.push(isoDay(new Date(Date.now() - i * 86400_000)));
  return out;
}
export const shortDay = (d: string) => new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));

const since = (days: number) => new Date(Date.now() - days * 86400_000);
const dayExpr = (col: string) => sql.raw(`to_char(${col} at time zone '${TZ}', 'YYYY-MM-DD')`);

function fill(days: string[], rows: { d: string; n: number }[]) {
  const m = new Map(rows.map((r) => [r.d, Number(r.n)]));
  return days.map((d) => m.get(d) ?? 0);
}

export async function inquiryTrend(days: number) {
  const ds = lastDays(days);
  const r = await db.execute<{ d: string; n: number }>(sql`select ${dayExpr("created_at")} d, count(*)::int n from inquiries where created_at >= ${since(days)} group by 1`);
  return { days: ds, values: fill(ds, r.rows) };
}

export async function stockFlow(days: number) {
  const ds = lastDays(days);
  const r = await db.execute<{ d: string; inn: number; out: number }>(sql`
    select ${dayExpr("created_at")} d,
      coalesce(sum(qty_change) filter (where qty_change > 0), 0)::int inn,
      coalesce(-sum(qty_change) filter (where qty_change < 0), 0)::int out
    from stock_movements where created_at >= ${since(days)} and type not in ('reserve','release') group by 1`);
  return {
    days: ds,
    in: fill(ds, r.rows.map((x) => ({ d: x.d, n: x.inn }))),
    out: fill(ds, r.rows.map((x) => ({ d: x.d, n: x.out }))),
  };
}

export async function salesTrend(days: number) {
  const ds = lastDays(days);
  const r = await db.execute<{ d: string; n: number }>(sql`select ${dayExpr("sold_at")} d, coalesce(sum(total),0)::float n from sales where status = 'completed' and sold_at >= ${since(days)} group by 1`);
  return { days: ds, values: fill(ds, r.rows) };
}

export async function topInquired(days: number, limit = 8) {
  const r = await db.execute<{ id: number | null; name: string; n: number }>(sql`
    select product_id id, max(product_name) name, count(*)::int n from inquiries
    where product_name is not null and created_at >= ${since(days)} group by product_id order by n desc, name limit ${limit}`);
  return r.rows;
}

export async function topSelling(days: number, limit = 10) {
  const r = await db.execute<{ id: number | null; name: string; qty: number; revenue: string }>(sql`
    select si.product_id id, max(si.name) name, sum(si.qty)::int qty, sum(si.line_total) revenue
    from sale_items si join sales s on s.id = si.sale_id
    where s.status = 'completed' and s.sold_at >= ${since(days)} group by si.product_id order by qty desc, name limit ${limit}`);
  return r.rows;
}

export async function categoryDistribution(limit = 10) {
  const r = await db.execute<{ name: string; n: number; units: number }>(sql`
    select c.name, count(p.id)::int n, coalesce(sum(p.stock_qty),0)::int units from categories c
    join products p on p.category_id = c.id and p.status = 'active' group by c.id order by n desc, c.name`);
  const rows = r.rows;
  if (rows.length <= limit) return rows;
  const head = rows.slice(0, limit - 1);
  const rest = rows.slice(limit - 1);
  return [...head, { name: `Other (${rest.length} categories)`, n: rest.reduce((a, b) => a + b.n, 0), units: rest.reduce((a, b) => a + b.units, 0) }];
}

export async function inquiryFunnel(days: number) {
  const r = await db.execute<{ status: string; source: string; n: number }>(sql`select status, source, count(*)::int n from inquiries where created_at >= ${since(days)} group by 1, 2`);
  return r.rows;
}

export async function salesSummary(days: number) {
  const r = await db.execute<{ n: number; revenue: string; discount: string; cost: string; missing: number }>(sql`
    select count(distinct s.id)::int n, coalesce(sum(si.line_total),0) - coalesce((select sum(discount) from sales where status='completed' and sold_at >= ${since(days)}),0) revenue,
      coalesce((select sum(discount) from sales where status='completed' and sold_at >= ${since(days)}),0) discount,
      coalesce(sum(si.unit_cost * si.qty),0) cost, count(*) filter (where si.unit_cost is null)::int missing
    from sales s join sale_items si on si.sale_id = s.id where s.status = 'completed' and s.sold_at >= ${since(days)}`);
  return r.rows[0]!;
}
