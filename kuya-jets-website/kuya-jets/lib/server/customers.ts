import "server-only";
import { and, eq, isNull, or, sql } from "drizzle-orm";
import { schema, type Tx } from "@/db";
import { normalizePhone } from "@/lib/phone";

/**
 * Customer matching rules (to avoid duplicate customer records):
 *  1. Same mobile number (after normalising 09xx / +639xx formats) → same customer.
 *  2. Otherwise same email (case-insensitive) → same customer.
 *  3. Otherwise a new customer is created.
 * A name match alone is NOT treated as the same person (two "Juan Dela Cruz"
 * are common); instead those show up under Customers → Possible duplicates for
 * staff to review and merge by hand.
 */
export async function findOrCreateCustomer(tx: Tx, input: { name: string; mobile?: string | null; email?: string | null }) {
  const mobile = normalizePhone(input.mobile);
  const email = input.email?.trim().toLowerCase() || null;
  const name = input.name.trim();

  const conds = [];
  if (mobile) conds.push(eq(schema.customers.mobile, mobile));
  if (email) conds.push(eq(schema.customers.email, email));

  if (conds.length) {
    const matches = await tx
      .select()
      .from(schema.customers)
      .where(and(isNull(schema.customers.mergedIntoId), or(...conds)))
      .orderBy(schema.customers.id)
      .limit(5);
    const best = matches.find((m) => mobile && m.mobile === mobile) ?? matches[0];
    if (best) {
      // Fill in contact details we didn't have; never overwrite what staff entered.
      const patch: Partial<typeof schema.customers.$inferInsert> = {};
      if (!best.mobile && mobile) patch.mobile = mobile;
      if (!best.email && email) patch.email = email;
      if (Object.keys(patch).length) await tx.update(schema.customers).set(patch).where(eq(schema.customers.id, best.id));
      return { id: best.id, created: false };
    }
  }

  const [c] = await tx.insert(schema.customers).values({ name, mobile, email }).returning({ id: schema.customers.id });
  return { id: c!.id, created: true };
}

/**
 * Moves everything from `fromId` to `intoId` and marks `fromId` as merged.
 * Contact details missing on the kept record are copied over; notes are combined.
 */
export async function mergeCustomers(tx: Tx, fromId: number, intoId: number) {
  const [from] = await tx.select().from(schema.customers).where(eq(schema.customers.id, fromId)).for("update");
  const [into] = await tx.select().from(schema.customers).where(eq(schema.customers.id, intoId)).for("update");
  if (!from || !into || from.mergedIntoId || into.mergedIntoId) throw new Error("merge: customer missing or already merged");
  await tx.update(schema.inquiries).set({ customerId: intoId }).where(eq(schema.inquiries.customerId, fromId));
  await tx.update(schema.sales).set({ customerId: intoId }).where(eq(schema.sales.customerId, fromId));
  await tx.update(schema.followUps).set({ customerId: intoId }).where(eq(schema.followUps.customerId, fromId));
  await tx
    .update(schema.customers)
    .set({
      mobile: into.mobile ?? from.mobile,
      email: into.email ?? from.email,
      notes: [into.notes, from.notes && `(Merged from ${from.name}) ${from.notes}`].filter(Boolean).join("\n\n"),
    })
    .where(eq(schema.customers.id, intoId));
  await tx.update(schema.customers).set({ mergedIntoId: intoId, mobile: null, email: null }).where(eq(schema.customers.id, fromId));
}

/** Pairs of customers that might be the same person: same name (ignoring case and spaces). */
export async function possibleDuplicates(tx: Pick<Tx, "execute">) {
  const res = await tx.execute<{ a_id: number; a_name: string; a_mobile: string | null; a_email: string | null; b_id: number; b_name: string; b_mobile: string | null; b_email: string | null }>(sql`
    select a.id a_id, a.name a_name, a.mobile a_mobile, a.email a_email,
           b.id b_id, b.name b_name, b.mobile b_mobile, b.email b_email
    from customers a
    join customers b on a.id < b.id
      and regexp_replace(lower(a.name), '\s+', ' ', 'g') = regexp_replace(lower(b.name), '\s+', ' ', 'g')
    where a.merged_into_id is null and b.merged_into_id is null
    order by a.name limit 100`);
  return res.rows;
}
