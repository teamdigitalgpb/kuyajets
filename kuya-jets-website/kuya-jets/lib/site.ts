/**
 * Business information for Kuya Jet's.
 *
 * Source: the store's Facebook page
 * https://www.facebook.com/profile.php?id=100090614825691
 * (checked 14 Dec 2026). Anything the page does not state is set to `null`
 * and shown on the site as "not yet listed". Fill it in here and it updates
 * everywhere.
 */
export const site = {
  name: "Kuya Jet's",
  category: "Motorsports store",
  tagline:
    "Your one-stop shop for motorcycle and car tires, and motorcycle accessories.",
  services: [
    "Motorcycle parts",
    "Motorcycle accessories",
    "Motorcycle repair",
    "Motorcycle tires",
    "Car tires",
  ],
  address: {
    line1: "Bantigue & Ticad",
    town: "Bantayan",
    province: "Cebu",
    postal: "6052",
    country: "Philippines",
  },
  // Map search text. Replace with exact coordinates ("11.2,123.7") for a precise pin.
  mapQuery: "Bantigue, Bantayan, Cebu, Philippines",
  phone: "0948 176 3592",
  phoneIntl: "+639481763592",
  facebook: "https://www.facebook.com/profile.php?id=100090614825691",
  email: null as string | null,
  /** Not listed on Facebook. Example: [{ days: "Mon–Sat", time: "8:00 AM – 6:00 PM" }] */
  hours: null as { days: string; time: string }[] | null,
  url: "https://kuyajets.example.com", // replace with the real domain once you have one
} as const;

export const addressLine = `${site.address.line1}, ${site.address.town}, ${site.address.province} ${site.address.postal}`;

export const mapsLink = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(site.mapQuery)}`;
export const directionsLink = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(site.mapQuery)}`;
export const mapEmbed = `https://maps.google.com/maps?q=${encodeURIComponent(site.mapQuery)}&z=14&output=embed`;
