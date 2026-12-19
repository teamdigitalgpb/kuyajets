/** Formatting helpers. Times are shown in the store's time zone (Philippines). */
export const TZ = "Asia/Manila";

const pesoFmt = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP", minimumFractionDigits: 2 });
const pesoWhole = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP", maximumFractionDigits: 0 });

/** ₱1,450 for whole amounts, ₱1,450.50 otherwise. Accepts numeric strings from the database. */
export function peso(v: number | string | null | undefined) {
  const n = Number(v ?? 0);
  return Number.isInteger(n) ? pesoWhole.format(n) : pesoFmt.format(n);
}

export const num = (n: number | string) => new Intl.NumberFormat("en-PH").format(Number(n));

export function dateTime(d: Date | string | null | undefined) {
  if (!d) return "";
  return new Intl.DateTimeFormat("en-PH", { timeZone: TZ, dateStyle: "medium", timeStyle: "short" }).format(new Date(d));
}
export function dateOnly(d: Date | string | null | undefined) {
  if (!d) return "";
  return new Intl.DateTimeFormat("en-PH", { timeZone: TZ, dateStyle: "medium" }).format(new Date(d));
}

/** "3 min ago", "yesterday", "12 Dec". */
export function ago(d: Date | string, now = new Date()) {
  const s = Math.round((now.getTime() - new Date(d).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 172800) return "yesterday";
  if (s < 604800) return `${Math.floor(s / 86400)} days ago`;
  return dateOnly(d);
}

/** yyyy-mm-dd in Manila time, for <input type="date"> values and day buckets. */
export function isoDay(d: Date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}
/** Value for <input type="datetime-local"> in Manila time. */
export function localDateTimeValue(d: Date = new Date()) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(d)
      .map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}
/** Parses a datetime-local value typed in Manila time (UTC+8, no DST). */
export function parseManilaLocal(v: string) {
  const d = new Date(`${v}${v.length === 16 ? ":00" : ""}+08:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}
