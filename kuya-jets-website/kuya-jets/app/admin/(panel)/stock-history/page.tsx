import { and, desc, eq, gte, ilike, lt, or, sql, type SQL } from "drizzle-orm";
import type { Metadata } from "next";
import { AdminPagination } from "@/components/admin/AdminPagination";
import { FilterForm } from "@/components/admin/client";
import { MOVEMENT_LABEL, MovementTable } from "@/components/admin/MovementTable";
import { PageTitle } from "@/components/admin/ui";
import { db, schema } from "@/db";
import { escapeLike, int, pageParam, str } from "@/lib/server/admin-data";
import { requireUser } from "@/lib/server/auth";

export const metadata: Metadata = { title: "Stock history" };
type SP = Promise<Record<string, string | string[] | undefined>>;
const { stockMovements: M, products: P, users: U } = schema;

export default async function StockHistory({ searchParams }: { searchParams: SP }) {
  await requireUser("products.view");
  const sp = await searchParams;
  const where: (SQL | undefined)[] = [];
  const q = str(sp.q).trim();
  if (q) where.push(or(ilike(P.name, `%${escapeLike(q)}%`), ilike(P.sku, `%${escapeLike(q)}%`), ilike(M.reference, `%${escapeLike(q)}%`), ilike(M.reason, `%${escapeLike(q)}%`)));
  const product = int(sp.product);
  if (product) where.push(eq(M.productId, product));
  const type = str(sp.type);
  if (type in MOVEMENT_LABEL) where.push(eq(M.type, type as keyof typeof MOVEMENT_LABEL));
  const from = str(sp.from), to = str(sp.to);
  if (/^\d{4}-\d{2}-\d{2}$/.test(from)) where.push(gte(M.createdAt, new Date(`${from}T00:00:00+08:00`)));
  if (/^\d{4}-\d{2}-\d{2}$/.test(to)) where.push(lt(M.createdAt, new Date(new Date(`${to}T00:00:00+08:00`).getTime() + 86400_000)));
  const user = str(sp.user);
  if (/^[0-9a-f-]{36}$/.test(user)) where.push(eq(M.userId, user));

  const page = pageParam(sp.page);
  const per = 50;
  const cond = and(...where);
  const [rows, [{ total }], staff, [prod]] = await Promise.all([
    db
      .select({ m: M, productName: P.name, sku: P.sku, userName: U.name })
      .from(M)
      .innerJoin(P, eq(P.id, M.productId))
      .leftJoin(U, eq(U.id, M.userId))
      .where(cond)
      .orderBy(desc(M.createdAt), desc(M.id))
      .limit(per)
      .offset((page - 1) * per),
    db.select({ total: sql<number>`count(*)::int` }).from(M).innerJoin(P, eq(P.id, M.productId)).where(cond),
    db.select({ id: U.id, name: U.name }).from(U).orderBy(U.name),
    product ? db.select({ name: P.name }).from(P).where(eq(P.id, product)) : Promise.resolve([]),
  ]);

  const v = (k: string) => str(sp[k]);
  return (
    <>
      <PageTitle title="Stock history" actions={<a href={`/admin/export/movements?${new URLSearchParams(Object.entries(sp).filter(([, x]) => typeof x === "string") as [string, string][])}`} className="abtn-ghost">Download CSV</a>}>
        Every change to stock: who made it, when, the quantity before and after, and why.
        {prod && <> Showing <strong>{prod.name}</strong> only.</>}
      </PageTitle>
      <FilterForm>
        {product && <input type="hidden" name="product" value={product} />}
        <label className="flex-[2_1_12rem]"><span className="mb-1 block text-sm font-medium text-muted">Search</span><input name="q" type="search" defaultValue={v("q")} placeholder="Product, SKU, reference or reason" className="admin-field" /></label>
        <label className="flex-[1_1_9rem]"><span className="mb-1 block text-sm font-medium text-muted">Type</span>
          <select name="type" defaultValue={v("type")} className="admin-field"><option value="">All</option>{Object.entries(MOVEMENT_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        </label>
        <label className="flex-[1_1_9rem]"><span className="mb-1 block text-sm font-medium text-muted">Staff</span>
          <select name="user" defaultValue={v("user")} className="admin-field"><option value="">Anyone</option>{staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
        </label>
        <label className="flex-[1_1_9rem]"><span className="mb-1 block text-sm font-medium text-muted">From</span><input name="from" type="date" defaultValue={v("from")} className="admin-field" /></label>
        <label className="flex-[1_1_9rem]"><span className="mb-1 block text-sm font-medium text-muted">To</span><input name="to" type="date" defaultValue={v("to")} className="admin-field" /></label>
      </FilterForm>
      <MovementTable rows={rows.map((r) => ({ ...r.m, productName: r.productName, sku: r.sku, userName: r.userName }))} />
      <AdminPagination page={page} pages={Math.max(1, Math.ceil(total / per))} total={total} params={sp} basePath="/admin/stock-history" noun="movements" />
    </>
  );
}
