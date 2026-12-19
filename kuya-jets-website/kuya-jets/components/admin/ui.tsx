import Link from "next/link";
import type { ReactNode } from "react";
import { INQUIRY_STATUS_LABEL, type InquiryStatus } from "@/lib/inquiry-status";
import { STATUS_LABEL, type StockStatus } from "@/lib/stock-status";

export function PageTitle({ title, children, actions, back }: { title: string; children?: ReactNode; actions?: ReactNode; back?: { href: string; label: string } }) {
  return (
    <div className="mb-6">
      {back && <Link href={back.href} className="mb-2 inline-flex min-h-9 items-center text-sm font-semibold text-enamel hover:underline">← {back.label}</Link>}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[2.6rem] font-black leading-[0.9] sm:text-5xl">{title}</h1>
          {children && <div className="mt-2 max-w-3xl text-muted">{children}</div>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </div>
  );
}

export function Panel({ title, children, actions, className = "" }: { title?: string; children: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <section className={`panel ${className}`}>
      {title && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-ink/10 px-4 py-3">
          <h2 className="font-sans text-lg font-bold normal-case tracking-normal">{title}</h2>
          {actions}
        </div>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}

export function Stat({ label, value, href, tone = "plain", note }: { label: string; value: ReactNode; href?: string; tone?: "plain" | "warn" | "bad" | "good"; note?: string }) {
  const color = { plain: "text-ink", warn: "text-[#8a6a00]", bad: "text-signal", good: "text-go" }[tone];
  const body = (
    <>
      <p className="text-sm font-medium text-muted">{label}</p>
      <p className={`mt-1 font-display text-5xl font-black leading-none ${color}`}>{value}</p>
      {note && <p className="mt-1 text-xs text-muted">{note}</p>}
    </>
  );
  return href ? (
    <Link href={href} className="panel block p-4 transition-colors hover:border-enamel">{body}</Link>
  ) : (
    <div className="panel p-4">{body}</div>
  );
}

const stockTone: Record<StockStatus, string> = {
  in: "border-go/40 bg-go/10 text-go",
  low: "border-[#c99a00] bg-sun/40 text-ink",
  out: "border-signal/40 bg-signal/10 text-signal",
  unavailable: "border-ink/20 bg-whitewash text-muted",
};
export function StockPill({ status }: { status: StockStatus }) {
  return <span className={`inline-flex whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-semibold ${stockTone[status]}`}>{STATUS_LABEL[status]}</span>;
}

const inqTone: Record<InquiryStatus, string> = {
  new: "border-enamel/40 bg-enamel/10 text-enamel-deep",
  contacted: "border-ink/20 bg-whitewash text-ink",
  waiting: "border-[#c99a00] bg-sun/30 text-ink",
  reserved: "border-jet/50 bg-sky/40 text-ink",
  completed: "border-go/40 bg-go/10 text-go",
  cancelled: "border-ink/20 bg-ink/5 text-muted",
};
export function InquiryPill({ status }: { status: InquiryStatus }) {
  return <span className={`inline-flex whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-semibold ${inqTone[status]}`}>{INQUIRY_STATUS_LABEL[status]}</span>;
}

export function Pill({ children, tone = "plain" }: { children: ReactNode; tone?: "plain" | "warn" | "bad" | "good" | "info" }) {
  const t = { plain: "border-ink/20 bg-whitewash text-ink", warn: "border-[#c99a00] bg-sun/30 text-ink", bad: "border-signal/40 bg-signal/10 text-signal", good: "border-go/40 bg-go/10 text-go", info: "border-enamel/40 bg-enamel/10 text-enamel-deep" }[tone];
  return <span className={`inline-flex whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-semibold ${t}`}>{children}</span>;
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-[4px] border-2 border-dashed border-ink/25 px-6 py-10 text-center">
      <p className="text-lg font-semibold">{title}</p>
      {children && <div className="mx-auto mt-1 max-w-md text-muted">{children}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** Horizontally scrollable wrapper so wide tables never break the page on phones. */
export function TableWrap({ children }: { children: ReactNode }) {
  return <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">{children}</div>;
}

export function Notice({ children, tone = "info" }: { children: ReactNode; tone?: "info" | "warn" | "bad" | "good" }) {
  const t = { info: "border-enamel/40 bg-enamel/5", warn: "border-[#c99a00] bg-sun/25", bad: "border-signal/50 bg-signal/5 text-signal", good: "border-go/40 bg-go/5 text-go" }[tone];
  return <div className={`mb-5 rounded-[4px] border-2 px-4 py-3 ${t}`}>{children}</div>;
}
