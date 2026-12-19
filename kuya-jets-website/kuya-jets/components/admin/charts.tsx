"use client";

import Link from "next/link";
import { useState } from "react";

/**
 * Small, dependency-free SVG charts for the dashboard.
 * Colours: brand blue for single series; blue + orange for the in/out pair
 * (validated for colour-blind separation; orange is below 3:1 contrast, so
 * every chart has a legend, hover values and a "Show as table" view).
 * Marks: ≤24px bars, 4px rounded data end, square at the baseline, recessive grid.
 */
import { SERIES_1 as S1 } from "@/lib/chart-colors";
const GRID = "#e6e1d5";
const AXIS = "#555a61";

const niceMax = (v: number) => {
  if (v <= 4) return 4;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
};

/** Bar path with a 4px rounded top and a square base. */
function colPath(x: number, y: number, w: number, h: number) {
  if (h <= 0) return "";
  const r = Math.min(4, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

function TableView({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <details className="mt-2 text-sm">
      <summary className="cursor-pointer font-semibold text-enamel">Show as table</summary>
      <div className="mt-2 max-h-64 overflow-auto">
        <table className="tbl">
          <thead><tr>{head.map((h, i) => <th key={h} className={i ? "num" : ""}>{h}</th>)}</tr></thead>
          <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className={j ? "num" : ""}>{c}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </details>
  );
}

type Series = { name: string; color: string; values: number[] };

/** Columns over time. One series, or two side by side (e.g. stock in vs out). */
export function ColumnChart({ labels, series, unit = "", height = 200, label }: { labels: string[]; series: Series[]; unit?: string; height?: number; label: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 640, H = height, padL = 34, padB = 22, padT = 8;
  const max = niceMax(Math.max(1, ...series.flatMap((s) => s.values)));
  const band = (W - padL) / Math.max(1, labels.length);
  const groupW = Math.min(band * 0.7, series.length * 24 + (series.length - 1) * 2);
  const colW = (groupW - (series.length - 1) * 2) / series.length;
  const y = (v: number) => padT + (H - padT - padB) * (1 - v / max);
  const ticks = [0, max / 2, max];
  const every = Math.ceil(labels.length / 8);
  const total = series.map((s) => s.values.reduce((a, b) => a + b, 0));

  return (
    <figure>
      {series.length > 1 && (
        <ul className="mb-2 flex flex-wrap gap-4 text-sm" aria-hidden="true">
          {series.map((s, i) => (
            <li key={s.name} className="flex items-center gap-1.5"><span className="inline-block size-3 rounded-[2px]" style={{ background: s.color }} />{s.name} <span className="text-muted">({total[i]}{unit})</span></li>
          ))}
        </ul>
      )}
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={`${label}. ${series.map((s, i) => `${s.name}: ${total[i]}${unit} in total`).join(". ")}.`} onMouseLeave={() => setHover(null)}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={padL} x2={W} y1={y(t)} y2={y(t)} stroke={GRID} strokeWidth={1} />
              <text x={padL - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill={AXIS}>{Math.round(t)}</text>
            </g>
          ))}
          {labels.map((l, i) => {
            const gx = padL + band * i + (band - groupW) / 2;
            return (
              <g key={l + i}>
                {hover === i && <rect x={padL + band * i} y={padT} width={band} height={H - padT - padB} fill="#16181b" opacity={0.05} />}
                {series.map((s, j) => (
                  <path key={s.name} d={colPath(gx + j * (colW + 2), y(s.values[i] ?? 0), colW, y(0) - y(s.values[i] ?? 0))} fill={s.color} />
                ))}
                {i % every === 0 && <text x={padL + band * i + band / 2} y={H - 6} textAnchor="middle" fontSize="11" fill={AXIS}>{l}</text>}
                <rect x={padL + band * i} y={0} width={band} height={H} fill="transparent" onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} tabIndex={-1} />
              </g>
            );
          })}
          <line x1={padL} x2={W} y1={y(0)} y2={y(0)} stroke={AXIS} strokeWidth={1} />
        </svg>
        {hover !== null && (
          <div
            className="pointer-events-none absolute top-0 z-10 rounded-[3px] border border-ink/20 bg-board px-2.5 py-1.5 text-sm shadow-md"
            style={{ left: `${Math.min(80, Math.max(0, ((padL + band * hover + band / 2) / W) * 100 - 8))}%` }}
          >
            <p className="font-semibold">{labels[hover]}</p>
            {series.map((s) => (
              <p key={s.name} className="flex items-center gap-1.5"><span className="inline-block size-2.5 rounded-[2px]" style={{ background: s.color }} />{s.name}: <strong>{s.values[hover]}{unit}</strong></p>
            ))}
          </div>
        )}
      </div>
      <TableView head={["Day", ...series.map((s) => s.name)]} rows={labels.map((l, i) => [l, ...series.map((s) => s.values[i] ?? 0)])} />
    </figure>
  );
}

/** Ranked horizontal bars with the label above each bar and the value at its end. */
export function BarList({ rows, unit = "", label, empty }: { rows: { label: string; value: number; href?: string; note?: string }[]; unit?: string; label: string; empty: string }) {
  if (!rows.length) return <p className="text-muted">{empty}</p>;
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <figure aria-label={label}>
      <ol className="grid gap-2.5">
        {rows.map((r) => (
          <li key={r.label} title={`${r.label}: ${r.value}${unit}`}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              {r.href ? <Link href={r.href} className="truncate hover:underline">{r.label}</Link> : <span className="truncate">{r.label}</span>}
              <span className="shrink-0 font-semibold tabular-nums">{r.value.toLocaleString()}{unit}{r.note && <span className="ml-1 font-normal text-muted">{r.note}</span>}</span>
            </div>
            <div className="mt-1 h-2.5 rounded-r-[4px]" style={{ width: `${Math.max(1.5, (r.value / max) * 100)}%`, background: S1 }} aria-hidden="true" />
          </li>
        ))}
      </ol>
      <TableView head={["Item", "Value"]} rows={rows.map((r) => [r.label, `${r.value}${unit}`])} />
    </figure>
  );
}

