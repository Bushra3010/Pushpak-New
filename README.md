# Pushpak ERP — Parts Inventory & Catalogue (Demo)

Spare-parts catalogue and inventory system for Pushpak Refrigeration Centre. Data is stored in Supabase (see "Database (Supabase)" below).

## Run

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # static build in dist/ (can be hosted anywhere)
```

## Two parts

| URL | What |
| --- | --- |
| `/#/` | Portal page → choose Admin or Catalogue |
| `/#/admin` | Admin ERP (demo staff logins shown on sign-in page) — Dashboard, Item Master, New/Edit item with photos, Categories & sub-categories, Brands, Stock Ledger (in/out/count), Enquiries inbox, Settings |
| `/#/catalogue` | Catalogue view — category browse, search, filters, stock availability, photo gallery, full specs, enquiry list → enquiry appears in Admin |

Settings → *Reset demo data* restores the original sample data.

## v2 features (client feedback)

- **Roles:** Super Admin / Admin / Sub Admin (demo logins on the staff sign-in page). Permissions in `src/data/store.ts` → `ROLE_PERMS`.
- **Dynamic spec fields:** Categories & Fields → common fields per category + extra fields per part type; plus one-off extra fields per item.
- **Private access:** website opens only for approved customers (mobile + 6-digit access code) — Customer Access page.
- **Private sharing:** share a single item, a single photo, a category, a brand or a hand-picked selection; each link opens only for its recipient, can expire and be revoked.
- **Protection (best effort):** no right-click / save / copy / print, blur on screenshot keys or when the tab is hidden. Phone screenshots cannot be blocked by any website.
- **Buying guides**, Instagram-style photo carousel, "more" descriptions, WhatsApp on every product, header + footer with address, map, social links.

## Android app (blocks screenshots)

The `android/` folder is a Capacitor wrapper around the same website. The app sets Android's `FLAG_SECURE`, so screenshots and screen recordings come out black.

```bash
APP=true npm run build && npx cap sync android
cd android && ./gradlew assembleDebug   # APK: android/app/build/outputs/apk/debug/app-debug.apk
```

Needs Java 21 and the Android SDK. iPhone apps cannot block screenshots (iOS only allows detecting them).

## Moving to Supabase (after approval)

All reads go through `useDB()` and all writes through `api.*` in `src/data/store.ts`. Screens don't touch storage directly, so the switch is confined to that file:

- Tables map 1:1 to `src/data/types.ts`: `categories` (with `subcategories` as a child table or JSONB), `brands`, `products`, `product_images`, `stock_movements`, `enquiries` + `enquiry_items`, `activity_log`, `settings`.
- Photos: replace `compressImage()` data URLs with uploads to a Supabase Storage bucket; store the public URL in `product_images.src`.
- Auth: replace the demo `signIn()` in `src/admin/AdminLayout.tsx` with Supabase Auth; protect writes with RLS (catalogue = read-only on `status = 'active'`, enquiries = insert-only for anon).
- Stock: move `adjustStock` into a Postgres function so the balance and the ledger row are written in one transaction.

## Leads & follow-ups

Admin → **Leads** keeps every WhatsApp, phone-call and walk-in enquiry in one list:

- Add a lead in seconds (paste the WhatsApp message as the requirement).
- Each lead shows how many days it has been pending, its next follow-up date (overdue / today), and whether a quotation was sent.
- Close a lead as **Won** or **Lost** (with the reason); add follow-up notes as you go.
- The dashboard shows Pending, Follow-up due, Quote not sent, Quote sent, and Won/Lost this month.
- Website enquiries can be moved into Leads with **Add to Leads**.

## Database (Supabase)

All data lives in Supabase (project `vdxesdobcoquszrssdam`). The app's public address and publishable key are in
`src/data/supabase.ts` — they are safe in the browser because every table uses row level security.

Set-up of a fresh project (SQL Editor, in this order): `supabase/schema.sql`, `supabase/leads.sql`, `supabase/signup.sql`, `supabase/spin360.sql`, `supabase/fast_load.sql`, `supabase/lead_desk.sql`, `supabase/users.sql`, `supabase/staff_password.sql`, `supabase/seed.sql`.
The first time the Super Admin signs in, the app loads the demo catalogue into the empty database.

- **Staff** sign in with email + password (Supabase Auth). A login works only if its email is on the Staff & Roles list and active.
  To add someone: Super Admin → Staff & Roles → Add staff, with an email and a password (no Supabase step needed). The same box changes a password.
- **Users** see only their own leads. Super Admin or Admin → **Users** → *Create user* sets the ID and password (no Supabase step needed),
  then **Leads** → tick leads → *Transfer*. The limit is enforced in the database (`supabase/users.sql`), not just on the screen.
  A transferred lead leaves the previous user's list. Users cannot add, delete or transfer leads. Removing a user unassigns their leads.
- **Customers** open the catalogue with their name and mobile number — no code. A new number is added to Customers and
  Leads automatically, with prices hidden until the shop taps **Show prices** on the Customers page.
  Customers can never read cost prices or other customers. Pause a customer to block them.
- **Leads** collect everything in one list: leads staff add (WhatsApp, calls, walk-ins), every website enquiry, and every new
  customer who signs up on the website, and the "Can't find your part? Send your requirement" form.

## 360° view

Every product has a **360°** button. Admin → item → *4 · 360° view*: record a short video of the part turning one full
circle (or choose 24–36 photos taken around it) and the app makes 36 angles, stored in Supabase Storage (bucket `spin360`).
Customers drag to turn the part, zoom, or let it spin. Items without 360° photos show a turnable schematic.

## Deploy

- **Cloudflare Pages** (main site, https://pushpak-parts-catalogue.pages.dev):
  `CLOUDFLARE=true npm run build && npx wrangler pages deploy dist --project-name pushpak-parts-catalogue --branch main`
  (`public/_headers` makes the APK download as a file.)
- **GitHub Pages** (https://bushra3010.github.io/Pushpak-New/) deploys automatically on every push to `main`.

## When supabase.co is blocked
Some Indian internet providers have blocked `supabase.co`. The Cloudflare site therefore also passes requests on under its own
address, `/sb/*` (`public/_worker.js`, `public/_routes.json`). The app switches between the two ways by itself (`src/data/supabase.ts`).
Both files must be part of every upload to Cloudflare Pages; the build puts them in `dist`.

## Photos
Item and category photos are files in Supabase Storage (bucket `spin360`, folder `photos/`); the item only keeps the address.
Older photos can still be inside the item data, which makes the app slow to open: they are moved by themselves when a Super Admin or Admin opens the app.
