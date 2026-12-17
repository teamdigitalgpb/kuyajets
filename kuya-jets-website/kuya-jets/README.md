# Kuya Jet's — store website

A product catalog and business information site for **Kuya Jet's**, a motorsports store in
Bantigue & Ticad, Bantayan, Cebu. Customers check prices and in-store stock online, then buy at the
shop. There is **no cart, checkout, payment or delivery**, on purpose.

> ⚠️ **The products, prices and stock counts in `data/products.ts` are DEMO DATA.** Replace them with
> the store's real inventory before going live (see below), then set `IS_DEMO_DATA = false`.

## Tech stack

| Part | Choice | Why |
| --- | --- | --- |
| Framework | Next.js 15 (App Router), static export | Fast, SEO-friendly HTML for every page; hosts free on Vercel, Netlify or Cloudflare Pages |
| Language | TypeScript | Catches typos in product data before they reach the site |
| Styling | Tailwind CSS 4 | "Painted shop sign" design tokens (logo blues, enamel red, whitewash board), in `app/globals.css` |
| Motion | CSS + Framer Motion | One hero "paint on" moment, mobile menu, filter transitions. Respects "reduce motion" |
| Fonts | Big Shoulders Display + Archivo (self-hosted via Fontsource) | No external font requests |
| Inventory | `data/products.ts` now, **Supabase** when you want staff to edit online | No backend needed to launch |

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # builds the static site into /out
npm start          # serves /out locally
```

Deploy: push to GitHub and import into Vercel (zero config), or upload the `out/` folder to any static host.

## Pages

| URL | What's there |
| --- | --- |
| `/` | Hero with live "On the shelf now" board, intro, categories, popular items, why choose us, visit CTA |
| `/products/` | Full catalog: search, category tabs, brand / availability filters, price & stock sorting. `?category=car-tires` deep-links a category |
| `/about/` | The shop, what it offers, trust points, placeholders for store photos |
| `/contact/` | Address, Google Map, phone, Facebook, hours, directions |
| `/admin/` | Staff inventory editor (only works once Supabase is set up; hidden from search engines) |

## Updating business details

Edit **`lib/site.ts`**. Everything (header, footer, contact page, SEO data) reads from it.

Things the Facebook page didn't list, which you should fill in:

- `hours` — opening hours (the site currently asks visitors to call first)
- `email` — if the shop has one
- `mapQuery` — swap in exact coordinates like `"11.2167,123.7333"` for a precise map pin
- `url` — your real domain once you have one

Store photos: put files in `public/store/` and replace the placeholders in `app/about/page.tsx`.

## Updating products, prices and stock

### Option A — edit the file (works today, no accounts needed)

Open **`data/products.ts`**. Each product looks like this:

```ts
{ id: "MT-001", name: "Street tire 80/90-17 tubeless", brand: "IRC", category: "moto-tires",
  description: "Everyday rear tire…", price: 1450, quantity: 12, featured: true },
```

| Field | Meaning |
| --- | --- |
| `id` | Unique code, never reuse one. Use a prefix per category: `MT-` motorcycle tires, `CT-` car tires, `MP-` parts, `AC-` accessories, `TC-` tire care |
| `category` | One of `moto-tires`, `car-tires`, `moto-parts`, `accessories`, `tire-care` (add more in `lib/inventory.ts`) |
| `price` | Selling price in pesos, number only |
| `quantity` | Units physically in the shop right now |
| `lowStockAt` | Optional. "Low stock" shows at or below this number (default 3) |
| `image` | Optional. `/products/mt-001.jpg` for a file in `public/products/`, or a full URL. Without it, a line drawing of the category shows |
| `available` | Optional. `false` = "Not available" (stays visible, price greyed) |
| `featured` | Optional. `true` = shown on the home page |

**Stock status is automatic** — never type it in:
`quantity 0` → Out of stock · `≤ lowStockAt` → Low stock · otherwise → In stock · `available: false` → Not available.
Out-of-stock items stay listed and clearly marked.

After editing, rebuild/redeploy (Vercel does it automatically on every push).

### Option B — staff edit stock online (Supabase)

Best once stock changes daily and someone at the counter should update it from a phone.

1. Create a free project at [supabase.com](https://supabase.com).
2. **SQL Editor → New query** → paste `supabase/schema.sql` → **Run**. This creates the `products`
   table, a `staff` list, security rules (anyone can read; only staff can change) and a
   `product-images` photo bucket.
3. **Authentication → Users → Add user** with the owner's email and a strong password. Then run the
   last commented line of `schema.sql` with that email to put them on the staff list.
4. Copy `.env.example` to `.env.local` and fill in the **Project URL** and **anon key**
   (Settings → API). Add the same two variables in your host's environment settings, then redeploy.
5. Open `/admin`, sign in, and press **Copy file products into the database** once.

From then on, staff can at `/admin`: add products, edit names/prices/descriptions, change
quantities with +/− buttons, upload photos, mark items unavailable, and choose home-page items.
The public catalog loads live stock from the database (falling back to the file if it can't connect).

Security notes: the anon key is safe to expose — the row-level security rules in `schema.sql` are what
stop visitors from writing. Only users listed in `public.staff` can change anything. The admin page
is not linked from the site and is excluded from search engines.

## Project structure

```
app/                 pages (home, products, about, contact, admin), layout, SEO files
components/          Header, Footer, Hero, Catalog, ProductCard, StockBadge, …
data/products.ts     the product list (DEMO DATA for now)
lib/site.ts          business info from the Facebook page
lib/inventory.ts     product type, categories, stock-status rules, peso formatting
lib/useInventory.ts  loads products from the file or Supabase
supabase/schema.sql  database tables + security rules
preview/             builds a single-file preview of the site (node preview/build.mjs, after npm run build)
public/logo.png      the official logo, taken from the Facebook page
```

## Quality checks done

- Built with no type errors; no console errors on any page.
- No horizontal overflow at 320, 375, 390, 768, 1024 and 1440 px on all pages.
- Search, category, brand, availability and price/stock sorting tested; category deep links work.
- Mobile menu opens, closes on navigation and on Escape, locks page scroll while open.
- All internal links resolve. Touch targets are at least 44 px.
- Keyboard: skip link, visible focus rings, labelled form controls, `aria-current` on nav.
- Reduced motion: slides and count-ups are turned off.
- SEO: per-page titles and descriptions, Open Graph, `AutoPartsStore` structured data, sitemap, robots.

## Source of business information

Facebook page: https://www.facebook.com/profile.php?id=100090614825691 (checked 14 Dec 2026):
name, logo, category "Motorsports Store", intro text, address "Bantigue, 6052", cover banner
"Bantigue & Ticad, Bantayan, Cebu", mobile 0948 176 3592, and the services on the cover
(motorcycle parts, accessories & repair, car tires). Hours, email and an exact pin weren't listed.
