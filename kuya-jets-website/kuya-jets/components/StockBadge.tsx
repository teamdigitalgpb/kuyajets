import { STATUS_LABEL, type StockStatus } from "@/lib/inventory";

const tone: Record<StockStatus, string> = {
  in: "bg-go/10 text-go ring-go/25",
  low: "bg-amber/12 text-[#8a5f00] ring-amber/35",
  out: "bg-signal/10 text-signal ring-signal/30",
  unavailable: "bg-ink/8 text-muted ring-ink/15",
};
const dot: Record<StockStatus, string> = {
  in: "bg-go",
  low: "bg-amber",
  out: "bg-signal",
  unavailable: "bg-muted",
};

export function StockBadge({ status }: { status: StockStatus }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.8125rem] font-semibold ring-1 ${tone[status]}`}>
      <span className={`size-2 rounded-full ${dot[status]}`} aria-hidden="true" />
      {STATUS_LABEL[status]}
    </span>
  );
}
