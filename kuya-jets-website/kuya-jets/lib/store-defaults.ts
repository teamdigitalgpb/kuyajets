/**
 * Store information shown on the public website. The owner edits these in
 * Admin → Settings; the values here are only the starting point.
 *
 * Sources: the store's Facebook page
 * https://www.facebook.com/profile.php?id=100090614825691 (checked 14 Dec 2026),
 * and the owner's answers on 17 Dec 2026 (both phone numbers, address is
 * Bantigue only, hours Mon–Sat 8:00 AM–5:30 PM, Messenger = the Facebook page,
 * map pin from the Google Maps listing "Jet's KUYA" at 11.1771391,123.7158107).
 * Anything not confirmed is left empty and shown as "not yet listed".
 */
export type Hours = { days: string; time: string };

export type StoreInfo = {
  name: string;
  legalName: string;
  tagline: string;
  about: string;
  services: string[];
  addressLine1: string;
  town: string;
  province: string;
  postal: string;
  /** Map search text or "lat,lng" for an exact pin. */
  mapQuery: string;
  phones: string[];
  email: string;
  facebookUrl: string;
  /** e.g. https://m.me/yourpage — leave empty if the page has no username. */
  messengerUrl: string;
  /** Number that has WhatsApp, any format. */
  whatsapp: string;
  hours: Hours[];
  siteUrl: string;
};

export type InventorySettings = { defaultLowStock: number };
export type NotificationSettings = { emailRecipients: string[] };
export type SalesSettings = { refPrefix: string };
/** demoData is set by the development seed so every page shows a "sample data" banner. */
export type FlagSettings = { demoData: boolean };

export const DEFAULT_STORE: StoreInfo = {
  name: "Kuya Jet's",
  legalName: "",
  tagline: "Your one-stop shop for motorcycle and car tires, and motorcycle accessories.",
  about:
    "Kuya Jet's is a motorsports store in Bantayan, Cebu. We sell motorcycle parts and accessories, motorcycle and car tires, and we repair motorcycles in the shop.",
  services: ["Motorcycle parts", "Motorcycle accessories", "Motorcycle repair", "Motorcycle tires", "Car tires"],
  addressLine1: "Bantigue",
  town: "Bantayan",
  province: "Cebu",
  postal: "6052",
  mapQuery: "11.1771391,123.7158107",
  phones: ["0948 176 3592", "0907 317 6128"],
  email: "",
  facebookUrl: "https://www.facebook.com/profile.php?id=100090614825691",
  messengerUrl: "https://www.facebook.com/profile.php?id=100090614825691",
  whatsapp: "",
  hours: [{ days: "Monday to Saturday", time: "8:00 AM – 5:30 PM" }],
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
};

export const DEFAULT_INVENTORY: InventorySettings = { defaultLowStock: 3 };
export const DEFAULT_NOTIFICATIONS: NotificationSettings = { emailRecipients: [] };
export const DEFAULT_SALES: SalesSettings = { refPrefix: "S" };
export const DEFAULT_FLAGS: FlagSettings = { demoData: false };

export const addressLine = (s: StoreInfo) =>
  [s.addressLine1, s.town, [s.province, s.postal].filter(Boolean).join(" ")].filter(Boolean).join(", ");
export const mapsLink = (s: StoreInfo) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(s.mapQuery)}`;
export const directionsLink = (s: StoreInfo) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(s.mapQuery)}`;
export const mapEmbed = (s: StoreInfo) => `https://maps.google.com/maps?q=${encodeURIComponent(s.mapQuery)}&z=15&output=embed`;
