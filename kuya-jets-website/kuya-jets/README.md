# Kuya Jet's: website, inventory and customer system

The website and back-office for **Kuya Jet's**, a motorcycle and car parts and tire store in
Bantigue, Bantayan, Cebu.

- **Public website**: home page, searchable product catalog with live stock, product pages,
  inquiry form, about, contact (map, phone, hours, Facebook/Messenger) and a Data Privacy Act notice.
  There is no online checkout or payment, on purpose: customers inquire, then buy at the shop.
- **Admin** (`/admin`): products and photos, categories, brands, stock in/out/count with full
  history, low-stock alerts, customer inquiries (CRM), customers, sales records, reports,
  staff accounts with roles, settings and an activity log.

How to use the admin day to day is in **[docs/STAFF-GUIDE.md](docs/STAFF-GUIDE.md)**.

---

## Contents

1. [Tech stack](#tech-stack)
2. [Run it on your computer](#run-it-on-your-computer)
3. [Environment variables](#environment-variables)
4. [Database: migrations, sample data, first admin](#database)
5. [Import the IMS spreadsheet](#import-the-ims-spreadsheet)
6. [Going live](#going-live)
7. [Deployment](#deployment)
8. [Backups](#backups)
9. [Email notifications](#email-notifications)
10. [Security and privacy](#security-and-privacy)
11. [Tests](#tests)
12. [Project structure](#project-structure)
13. [Extending: POS and more](#extending)

---

## Tech stack

| Part | Choice | Why |
| --- | --- | --- |
| App | Next.js 16 (App Router, server components, server actions), React 19, TypeScript | One codebase for the public site and the admin; pages are rendered on the server, so they're fast and indexable |
| Database | PostgreSQL 14+ with Drizzle ORM | Real transactions and row locks keep stock correct when two people sell at once; constraints stop negative stock at the database level |
| Auth | Own session system: scrypt password hashes, random session tokens in an httpOnly cookie (only a SHA-256 of the token is stored) | No third-party login service to pay for or configure |
| Photos | Resized and re-encoded with sharp (WebP, metadata stripped); stored on disk or any S3-compatible bucket | Small, fast images; uploaded files can't carry scripts or GPS data |
| Styling | Tailwind CSS 4, self-hosted fonts (Big Shoulders Display, Archivo) | No external font or script requests |
| Email | Optional SMTP via nodemailer | Works with Gmail (App Password) or any mail provider |

Node.js **20.12 or newer** is required (22 LTS recommended).

## Run it on your computer

```bash
cd kuya-jets-website/kuya-jets
npm install
cp .env.example .env.local          # then edit DATABASE_URL
createdb kuyajets                   # or create the database in pgAdmin / your host
npm run db:migrate                  # creates the tables
npm run db:seed:dev                 # optional: sample products, customers, inquiries and sales
npm run dev                         # http://localhost:3000, admin at http://localhost:3000/admin
```

Sample sign-ins (sample data only), password `DevPassw0rd!2026`:
`owner@example.test` (Owner), `admin@example.test` (Administrator), `staff@example.test` (Staff).

Other commands:

| Command | What it does |
| --- | --- |
| `npm run build` / `npm start` | Production build and server |
| `npm run typecheck` | TypeScript check |
| `npm run db:generate` | Create a new migration after editing `db/schema.ts` |
| `npm run db:migrate` | Apply migrations (safe to run on every deploy) |
| `npm run db:seed:dev -- --reset` | Wipe the database and reload sample data (development only) |
| `npm run db:remove-sample` | Remove the sample data (see [Going live](#going-live)) |
| `npm run admin:create -- --email … --name "…"` | Create an Owner account (asks for the password) |
| `npm run import:ims -- "file.xlsm"` | Import the IMS spreadsheet (dry run unless `--commit`) |
| `npm run test:unit` / `test:integration` / `test:e2e` | Tests, see [Tests](#tests) |

## Environment variables

All settings are in **[.env.example](.env.example)** with comments. The short version:

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | yes | PostgreSQL connection string |
| `NEXT_PUBLIC_SITE_URL` | yes | Public address, e.g. `https://kuyajets.com` |
| `DATABASE_SSL` | hosted DBs | `true` for Neon, Supabase, RDS and most hosts |
| `STORAGE_DRIVER` + `S3_*` | serverless hosts | Where product photos are stored |
| `SMTP_URL`, `MAIL_FROM` | no | Email notifications |
| `CRON_SECRET` | no | Enables `/api/cron/reminders` |

Secrets only ever live in environment variables. Nothing secret is sent to the browser:
only variables starting with `NEXT_PUBLIC_` are, and the only one is the site address.

## Database

The schema is in `db/schema.ts`; SQL migrations are in `db/migrations/`.

**Main tables:** `users`, `sessions`, `categories`, `brands`, `products`, `product_images`,
`vehicle_compatibility`, `stock_movements`, `customers`, `inquiries`, `inquiry_notes`,
`follow_ups`, `sales`, `sale_items`, `notifications`, `activity_logs`, `settings`, `rate_limits`.

Rules the database enforces itself (so a bug can't break them):
stock can't go below 0, reserved stock can't exceed stock, prices can't be negative,
SKUs and emails are unique, quantities on inquiries and sales are positive.

**Stock only changes through `lib/server/stock.ts`**, which locks the product row, checks the
rule, updates the quantity and writes a `stock_movements` row with the previous quantity, the
change, the new quantity, the type, the person, the reason and a reference. Types:
`initial`, `stock_in`, `stock_out`, `adjustment` (a physical count), `sale`, `sale_void`,
`reserve` and `release`. **Inquiries never deduct stock.** Only a recorded sale does; a
reservation holds units (they stop counting as "available") without removing them.

### Sample data vs real data

`npm run db:seed:dev` loads clearly fake data: every product SKU starts with `DEMO-`, every
account ends in `@example.test`, and every page of the site and admin shows a yellow
"sample data" banner while it's loaded. It refuses to run when `NODE_ENV=production` or when
real products exist.

### First admin account

```bash
npm run admin:create -- --email owner@yourdomain.ph --name "Owner's Name"
```

It asks for a password (at least 10 characters with a letter and a number). Everyone else
is added from **Admin → Staff management**, which gives a one-time temporary password the
person must change when they first sign in.

## Import the IMS spreadsheet

The store's current inventory workbook (`Kuya Jets IMS 2026.xlsm`) can be imported:

```bash
npm run import:ims -- "/path/to/Kuya Jets IMS 2026.xlsm"                 # dry run, shows a summary
npm run import:ims -- "/path/to/Kuya Jets IMS 2026.xlsm" --commit --by owner@yourdomain.ph
```

- Reads the **STORAGE** sheet (category, item code, name, retail price, initial stock, shelf
  location) and computes stock the same way the workbook does:
  initial + INBOUND − OUTBOUND.
- On the current workbook: 5,118 items; 5,075 products and 43 labor/service items (skipped unless
  `--include-labor`); about 350 categories.
- **About 349 items have negative stock in the workbook** (more sold than received). They are
  imported with **0** and flagged **Needs recount**: filter Products by *Needs recount*, count the
  shelf, and use **Count** to set the real number.
- Items with no price (84 today) are always imported as Drafts. Without `--publish` everything is imported as **Draft**
  (hidden from the website) so you can check names and prices first; then use
  *Products → Status: Draft → Publish all priced drafts*. Add `--publish` to import as Active.
- Cost prices are not imported (the workbook's "COST PRICE" column isn't a cost). Add them per
  product if you want margins in reports.
- Re-running skips item codes that already exist, so it's safe to run twice.

## Going live

1. Create a **new, empty** production database and run `npm run db:migrate` against it.
   (If you loaded sample data into the database you're going live with, run
   `npm run db:remove-sample` first; it refuses to run if real products exist.)
2. `npm run admin:create` for the owner.
3. Sign in and check **Settings → Store information** (phones, hours, address, map pin,
   Facebook/Messenger, email, WhatsApp, registered business name, website address).
4. Import the products from the **latest** copy of the IMS workbook (the owner approved the import
   on 18 Dec 2026; keep using the spreadsheet until launch day, then import it so stock is current):
   `npm run import:ims -- "Kuya Jets IMS 2026.xlsm" --commit --publish --by owner@yourdomain.ph`.
   Print the recount list (Admin → Inventory → *Needs recount*) and count those shelves first.
   Tick *Feature on the home page* on a few popular items, and add photos for the best sellers.
5. Add staff accounts and choose what each person can do.
6. Set up [backups](#backups) and, if wanted, [email](#email-notifications).
7. Submit `https://yourdomain/sitemap.xml` in Google Search Console, and add the website link
   to the Facebook page and the Google Maps listing.

## Deployment

Any host that runs Node.js and can reach PostgreSQL works. Two tested setups:

### A. Small VPS (one server, everything on it), about ₱300–₱600/month

Good for one store: photos stay on the server's disk, no extra services.

```bash
# Ubuntu 24.04
sudo apt install -y postgresql nginx
sudo -u postgres createuser -P kuyajets && sudo -u postgres createdb -O kuyajets kuyajets
# install Node 22 (https://nodejs.org), then:
git clone <repo> && cd kuyajets/kuya-jets-website/kuya-jets
cp .env.example .env.local   # DATABASE_URL, NEXT_PUBLIC_SITE_URL=https://yourdomain, STORAGE_DRIVER=local
npm ci && npm run db:migrate && npm run build
npm run admin:create -- --email … --name "…"
```

Run it with systemd (or pm2) as `npm start` on port 3000, and put nginx in front with HTTPS
(Let's Encrypt via `certbot --nginx`). Set `client_max_body_size 50m;` in nginx so photo
uploads aren't cut off. To update: `git pull && npm ci && npm run db:migrate && npm run build`
and restart the service.

### B. Vercel + Neon (Postgres) + Cloudflare R2 (photos), free tiers to start

1. Create a Neon project (region Singapore) and copy its connection string.
2. Create an R2 bucket, enable public access (or connect a custom domain) and create an API token.
3. Import the repository into Vercel, set **Root Directory** to `kuya-jets-website/kuya-jets`.
4. Environment variables: `DATABASE_URL`, `DATABASE_SSL=true`, `DATABASE_POOL_MAX=3`,
   `NEXT_PUBLIC_SITE_URL`, `STORAGE_DRIVER=s3`, `S3_ENDPOINT=https://<account>.r2.cloudflarestorage.com`,
   `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_PUBLIC_URL`.
5. Run `npm run db:migrate` and `npm run admin:create` once from your computer with those
   variables in `.env.local`.
6. Optional: a Vercel Cron job hitting `/api/cron/reminders` with `CRON_SECRET`.

Serverless hosts have no permanent disk, so **`STORAGE_DRIVER=local` does not work there**.

## Backups

Everything (products, stock, customers, sales) is in PostgreSQL; photos are in `UPLOAD_DIR`
or the S3 bucket.

- **VPS:** a nightly dump kept for 14 days, plus a copy off the server:
  ```bash
  # /etc/cron.d/kuyajets-backup
  0 2 * * * postgres pg_dump -Fc kuyajets > /var/backups/kuyajets-$(date +\%F).dump && find /var/backups -name 'kuyajets-*.dump' -mtime +14 -delete
  ```
  Back up `storage/uploads` the same way (e.g. `rclone sync` to Google Drive or R2).
  Restore with `pg_restore -d kuyajets --clean kuyajets-YYYY-MM-DD.dump`.
- **Neon:** point-in-time restore is built in (7 days on the free plan). Also download a
  `pg_dump` once a week.
- Test a restore once, before you need it.

## Email notifications

In-admin notifications (the bell) always work. Email is optional:

1. Set `SMTP_URL` and `MAIL_FROM` (for Gmail: turn on 2-step verification, create an
   App Password, and use `smtps://you%40gmail.com:APP-PASSWORD@smtp.gmail.com:465`).
2. Restart the app. **Settings → My notifications** then lets each person tick "By email";
   **Settings → Stock, sales and email** can also send every new inquiry to extra addresses.

If email isn't configured, the admin says so; nothing pretends to send.

## Security and privacy

- Passwords: scrypt with a random salt; minimum 10 characters with a letter and a number.
  Temporary passwords must be changed at first sign-in. Changing a password signs out other devices.
- Sessions: 7 days, random 256-bit token, httpOnly + SameSite=Lax + Secure cookie; only its
  hash is stored. Deactivating an account or changing its role signs the person out at once.
- Access control: every admin page and every server action checks the user's permission on
  the server (`lib/permissions.ts`). Owner: everything. Administrator: everything except staff
  accounts. Staff: basics plus what the owner ticks. **Staff never see cost prices.**
- Validation: every form is validated on the server with zod; the database adds constraints.
  All queries are parameterised (Drizzle). React escapes all output; JSON-LD is escaped.
- Rate limits (stored in the database): sign-in by IP and by email, inquiry form by IP,
  password changes. The inquiry form also has a hidden honeypot field and a minimum fill time.
- Uploads: images only (checked by decoding them, not by file name), max 6 MB, re-encoded,
  metadata (including GPS) removed, random file names.
- CSV exports guard against spreadsheet formula injection.
- Headers: HSTS (production), X-Content-Type-Options, Referrer-Policy, Permissions-Policy, X-Frame-Options;
  `/admin` is `noindex` and never cached.
- Activity log: sign-ins, failed sign-ins, product/price changes, staff changes, merges,
  exports, settings changes, voided sales.
- **Data Privacy Act of 2012:** the inquiry form requires consent and links to `/privacy`,
  which says what is collected, why, who sees it, how long it's kept and how to ask for access
  or deletion. The consent time is saved on each inquiry. Customers can be erased from
  **Customers → (customer) → Erase personal details** (their sales keep totals but lose the name and contact).
  If the store processes many records it may need to register a Data Protection Officer with
  the National Privacy Commission; ask the NPC or a lawyer.

## Tests

```bash
npm run typecheck
npm run test:unit                                   # pure logic: phones, roles, validation
TEST_DATABASE_URL=postgres://…/kuyajets_test npm run test:integration   # stock, sales, reservations, customers
```

End-to-end (browser) tests drive the real site in Chromium (`npx playwright install chromium` once):

```bash
export TEST_DATABASE_URL=postgres://postgres@localhost:5432/kuyajets_test
DATABASE_URL=$TEST_DATABASE_URL npm run db:migrate
DATABASE_URL=$TEST_DATABASE_URL npm run db:seed:dev -- --reset
npm run build
DATABASE_URL=$TEST_DATABASE_URL INSECURE_COOKIES=true npx next start -p 3001 &
E2E_BASE_URL=http://localhost:3001 npm run test:e2e
```

They cover: catalog search, no cost prices in public pages, 404s, the inquiry form (saved with the
product, stock unchanged, server-side errors, spam bots dropped), SEO tags, sign-in protection
for admin pages and exports, wrong passwords, staff permissions, fake image uploads, stock in/out
with history and the "not enough stock" refusal, the inquiry → contacted → waiting → sale flow,
duplicate customers, every admin page loading, and no sideways scrolling on a 360 px phone.

The integration tests also check that three people selling the last unit at the same moment
results in exactly one sale.

## Project structure

```
app/
  (site)/              public website: home, products, product page, inquire, about, contact, privacy
  admin/               sign-in, and (panel)/ with every admin section (each has page.tsx + actions.ts)
  admin/export/        CSV downloads
  api/cron/reminders/  optional scheduled reminders
  media/               serves locally stored photos
  sitemap.ts robots.ts
components/site/       public UI        components/admin/  admin UI     components/ui/  shared form kit
db/                    schema.ts, client, migrations/
lib/                   formatting, phone numbers, permissions, validation, store defaults
lib/server/            server-only logic: auth, stock, sales, customers, notifications, catalog queries, storage
scripts/               migrate, seed, create admin, import IMS, remove sample data
tests/                 unit/, integration/, e2e/
docs/STAFF-GUIDE.md    how to use the admin
```

## Extending

- **POS:** sales go through `recordSale()` in `lib/server/sales.ts` (one transaction, row locks,
  receipt numbers). A POS screen or a barcode scanner app can call the same function; the
  "Record sale" screen already accepts a scanned SKU in its search box.
- **Online payments / delivery:** intentionally not built. Add only when the store asks.
- **SMS:** not built (it needs a paid provider such as Semaphore). `lib/server/notifications.ts`
  is the place to add it.
