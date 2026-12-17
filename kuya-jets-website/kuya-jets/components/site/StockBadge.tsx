import { STATUS_LABEL, type StockStatus } from "@/lib/stock-status";

/** A painted stock tag: a colour swatch plus the word, never colour alone. */
const tone: Record<StockStatus, string> = {
  in: "border-go text-go",
  low: "border-ink bg-sun text-ink",
  out: "border-signal bg-signal text-white",
  unavailable: "border-muted text-muted",
};

export function StockBadge({ status }: { status: StockStatus }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-[2px] border-2 px-2 py-0.5 text-[0.8125rem] font-bold uppercase tracking-[0.04em] ${tone[status]}`}>
      {STATUS_LABEL[status]}
    </span>
  );
}
