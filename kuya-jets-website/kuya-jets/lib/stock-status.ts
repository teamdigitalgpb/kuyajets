/** Stock status is never typed by hand: it is always computed from the numbers. */
export type StockStatus = "in" | "low" | "out" | "unavailable";

export const STATUS_LABEL: Record<StockStatus, string> = {
  in: "In stock",
  low: "Low stock",
  out: "Out of stock",
  unavailable: "Not available",
};

/**
 * @param available units customers can buy now (stock minus reserved)
 * @param threshold low-stock point: at or below this (and above 0) is "low"
 */
export function stockStatus(available: number, threshold: number, active = true): StockStatus {
  if (!active) return "unavailable";
  if (available <= 0) return "out";
  if (available <= threshold) return "low";
  return "in";
}
