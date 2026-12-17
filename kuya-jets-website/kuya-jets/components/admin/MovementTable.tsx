import Link from "next/link";
import { Pill } from "@/components/admin/ui";
import { dateTime } from "@/lib/format";

export const MOVEMENT_LABEL = {
  initial: "Opening stock",
  stock_in: "Stock in",
  stock_out: "Stock out",
  adjustment: "Adjustment",
  sale: "Sale",
  sale_void: "Sale voided",
  reserve: "Reserved",
  release: "Reservation released",
} as const;
const TONE = { initial: "plain", stock_in: "good", stock_out: "warn", adjustment: "info", sale: "plain", sale_void: "warn", reserve: "info", release: "plain" } as const;

type Row = {
  id: number;
  productId: number;
  type: keyof typeof MOVEMENT_LABEL;
  qtyChange: number;
  prevQty: number;
  newQty: number;
  reason: string;
  reference: string;
  saleId: number | null;
  inquiryId: number | null;
  createdAt: Date;
  userName: string | null;
  productName: string | null;
  sku: string | null;
};

export function MovementTable({ rows, showProduct = true }: { rows: Row[]; showProduct?: boolean }) {
  if (!rows.length) return <p className="text-muted">No stock movements yet.</p>;
  return (
    <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <table className="tbl min-w-[760px]">
        <thead>
          <tr>
            <th>When</th>
            {showProduct && <th>Product</th>}
            <th>Type</th>
            <th className="num">Before</th>
            <th className="num">Change</th>
            <th className="num">After</th>
            <th>By</th>
            <th>Reason / reference</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((m) => (
            <tr key={m.id}>
              <td className="whitespace-nowrap">{dateTime(m.createdAt)}</td>
              {showProduct && (
                <td>
                  <Link href={`/admin/products/${m.productId}`} className="font-semibold hover:underline">{m.productName}</Link>
                  <span className="block font-mono text-xs text-muted">{m.sku}</span>
                </td>
              )}
              <td><Pill tone={TONE[m.type]}>{MOVEMENT_LABEL[m.type]}</Pill></td>
              <td className="num">{m.prevQty}</td>
              <td className={`num font-semibold ${m.qtyChange > 0 ? "text-go" : m.qtyChange < 0 ? "text-signal" : "text-muted"}`}>
                {m.qtyChange > 0 ? `+${m.qtyChange}` : m.qtyChange === 0 ? "0" : `−${-m.qtyChange}`}
              </td>
              <td className="num font-semibold">{m.newQty}</td>
              <td>{m.userName ?? <span className="text-muted">System</span>}</td>
              <td className="max-w-[22rem]">
                {m.reason}
                {(m.reference || m.saleId || m.inquiryId) && (
                  <span className="block text-xs text-muted">
                    {m.saleId ? <Link href={`/admin/sales/${m.saleId}`} className="underline">{m.reference || "Sale"}</Link> : m.reference}
                    {m.inquiryId && <> · <Link href={`/admin/inquiries/${m.inquiryId}`} className="underline">Inquiry</Link></>}
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
