/**
 * Philippine mobile number helpers. Customer records are matched on the
 * normalised number, so "0917 123 4567", "+63 917-123-4567" and "639171234567"
 * are the same person.
 */
export function normalizePhone(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const digits = raw.replace(/[^\d+]/g, "");
  if (!digits) return null;
  let d = digits.replace(/^\+/, "");
  if (/^09\d{9}$/.test(d)) d = "63" + d.slice(1);
  if (/^9\d{9}$/.test(d)) d = "63" + d;
  if (/^639\d{9}$/.test(d)) return "+" + d;
  // Not a PH mobile: keep digits (and a leading +) so landlines still match exactly.
  return digits.length >= 7 ? digits : null;
}

/** +639171234567 → 0917 123 4567 */
export function displayPhone(p: string | null | undefined) {
  if (!p) return "";
  const m = /^\+63(9\d{2})(\d{3})(\d{4})$/.exec(p);
  return m ? `0${m[1]} ${m[2]} ${m[3]}` : p;
}

/** Digits only in international form, for wa.me links. */
export const waNumber = (p: string) => (normalizePhone(p) ?? p).replace(/\D/g, "");
