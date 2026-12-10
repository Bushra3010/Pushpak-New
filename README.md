# Pushpak ERP — Parts Inventory & Catalogue (Demo)

Demo build for client approval. **No backend** — all data lives in the browser's localStorage and is seeded with 24 sample parts.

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
| `/#/admin` | Admin ERP (demo login, any credentials) — Dashboard, Item Master, New/Edit item with photos, Categories & sub-categories, Brands, Stock Ledger (in/out/count), Enquiries inbox, Settings |
| `/#/catalogue` | Catalogue view — category browse, search, filters, stock availability, photo gallery, full specs, enquiry list → enquiry appears in Admin |

Settings → *Reset demo data* restores the original sample data.

## Moving to Supabase (after approval)

All reads go through `useDB()` and all writes through `api.*` in `src/data/store.ts`. Screens don't touch storage directly, so the switch is confined to that file:

- Tables map 1:1 to `src/data/types.ts`: `categories` (with `subcategories` as a child table or JSONB), `brands`, `products`, `product_images`, `stock_movements`, `enquiries` + `enquiry_items`, `activity_log`, `settings`.
- Photos: replace `compressImage()` data URLs with uploads to a Supabase Storage bucket; store the public URL in `product_images.src`.
- Auth: replace the demo `signIn()` in `src/admin/AdminLayout.tsx` with Supabase Auth; protect writes with RLS (catalogue = read-only on `status = 'active'`, enquiries = insert-only for anon).
- Stock: move `adjustStock` into a Postgres function so the balance and the ledger row are written in one transaction.
