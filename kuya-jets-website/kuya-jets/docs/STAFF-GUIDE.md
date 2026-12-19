# Kuya Jet's admin: staff guide

Sign in at **yourwebsite/admin**. Use your own account; never share a password. Everything you
change is saved under your name.

What you see depends on your role. **Owner** can do everything. **Administrator** can do
everything except manage staff accounts. **Staff** see products, stock and inquiries, plus
whatever the owner ticked for them (for example "Record sales"). Staff never see cost prices.

---

## Products

**Add a product:** Products → **Add product**. Fill in the name, SKU (the item code; must be
unique), category, price, and optionally brand, description, specifications (one per line,
like `Size: 80/90-17`), cost price, low-stock alert level and shelf location. Opening stock is
entered when you create it. Then add photos and the vehicles it fits.

- **Status** decides what customers see: *Active* is on the website, *Draft* is hidden while
  you prepare it, *Archived* is hidden but its history is kept.
- **Feature on the home page** puts it in the home page's featured list.
- **Photos:** JPG, PNG, WebP or HEIC up to 6 MB. They are resized and location data is removed.
  The first photo is the main one; use *Make main* to change it and fill in the short
  description (it helps blind visitors and Google).
- **Vehicle compatibility:** add each model it fits (e.g. Honda Click 125i, 2018–2024).
  Customers can search the website by model.
- **Price changes** are recorded in the Activity log.
- **Delete** only works for products that were never sold or moved; otherwise **Archive**.

**Categories and brands** (Owner/Admin) are managed on their own pages. Untick *Show* to hide a
category from the website.

## Stock

Every stock change is recorded in **Stock history** with who, when, before, change, after and why.
Stock can never go below zero.

| Button | Use it when | Example |
| --- | --- | --- |
| **Stock in** | Goods arrive | 20 pcs from supplier, reference DR-1043 |
| **Stock out** | Goods leave without a sale | Damaged, used in a repair job, returned to supplier |
| **Count** | The shelf count differs from the system | You count 7 but the system says 9 |
| *Record sale* | A customer buys | See Sales below; this deducts stock automatically |

The **Inventory** page shows everything with *Low stock*, *Out of stock* and *Needs recount*
filters. A product is "low" at or below its own alert level, or the store default
(Settings → Stock, sales and email). You get a notification when a product becomes low or runs out.

**Needs recount:** items whose stock looked wrong in the old spreadsheet (negative numbers)
were imported as 0 with this flag. Count the shelf and press **Count**; the flag clears.

**Reserved stock:** when a customer asks you to hold an item, it's *reserved*: still on the
shelf, but no longer "available" to others. It's released when you cancel or complete the
inquiry, or used up when you record the sale.

## Customer inquiries

New inquiries from the website appear under **Customer inquiries** with a yellow count, and in
the bell. You can also record phone, walk-in or Messenger inquiries with **Record an inquiry**.

On an inquiry:

1. **Contact the customer** with the Call, Text, WhatsApp or Email buttons (they open your
   phone or apps; the system doesn't send messages itself).
2. **Log it** in the timeline: write what was said and choose *I contacted the customer*.
   A new inquiry then moves to *Contacted* automatically.
3. **Update the status:**
   - *New inquiry*: nobody has answered yet
   - *Contacted*: you've talked to them
   - *Waiting for confirmation*: waiting for the customer to decide
   - *Interested / reserved*: they want it; you can hold units for them here
   - *Completed*: they bought it (recording the sale does this for you)
   - *Cancelled / unsuccessful*: they didn't buy; write the reason as the outcome
4. **Assign** it to whoever is handling it, and **schedule a follow-up** if you need to call
   back. Due follow-ups show on the Overview and in the bell.
5. When the customer pays, press **Customer bought it: record sale**. The product, quantity,
   customer and reservation are filled in for you.

An inquiry never changes stock by itself.

## Customers

Customers are created automatically from inquiries and sales. The same mobile number (in any
format, 0917… or +63917…) or the same email is treated as the same person. Two different people
can share a name, so name matches are only *suggested* under **Customers → Possible duplicates**,
where you can merge them if they're really the same person.

Each customer page shows their inquiries, purchases, follow-ups and notes.

**Privacy requests:** if a customer asks to have their data deleted, open them and use
**Erase personal details** (Owner/Admin). Their sales totals stay for the books.

## Sales

**Record sale** (top right). Scan or type the SKU, or search by name, set quantity and price,
add a discount if any, choose the payment method, and optionally the POS receipt number and the
customer. **Save sale** deducts stock for every item at once; if any item doesn't have enough
stock, nothing is saved and you're told which one.

A mistaken sale can be **voided** (with a reason) by someone allowed to: the stock is returned
and the sale stays in the records marked *Void*.

## Reports

**Reports & analytics** shows inquiries, sales and stock movement over 7, 30, 90 days or a year,
best sellers, most-asked-about products, stock by category and the inquiry funnel. Every chart
has *Show as table*. **Download CSV** buttons export products, stock history, inquiries,
customers and sales for Excel or Google Sheets.

## Your account and notifications

**Settings → Change your password.** If someone set up your account, you'll be asked to replace
the temporary password the first time you sign in.

**Settings → My notifications** chooses what appears in your bell and (if the store has set up
email) what is also emailed to you.

## Owner only

- **Staff management:** add accounts (you'll get a one-time temporary password to give the
  person directly), change roles and permissions, reset passwords, deactivate people who leave
  (this signs them out immediately and keeps their history).
- **Settings → Store information:** phones, hours, address, map pin, Facebook/Messenger,
  WhatsApp, email and the text on the website. Changes show on the website right away.
- **Activity log:** sign-ins, failed sign-ins, price changes, staff changes, exports and more.
