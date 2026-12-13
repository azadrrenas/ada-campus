# Ada Campus Stores – Campus Inventory Management System

A bilingual (English / Turkish), Supabase-powered inventory system for a university campus store. Stock is **never typed in** – every quantity is recomputed from an append-only movement ledger, so a manager can always answer *"why does the system say 14 boxes of gloves when the shelf has 9?"*

---

## 1. Features

| Area | What you get |
|---|---|
| Auth & roles | Supabase Auth login/logout, protected routes, 4 roles (storekeeper, purchasing officer, manager, administrator), checks on server **and** database |
| Dashboard | 8 live summary cards, 4 charts (movements over time, receiving vs issuing, stock by category, lowest stock), recent activity, quick actions |
| Catalog | Products (search, filter by category/supplier/stock status, sort, paginate, activate/deactivate), categories (safe delete), suppliers (with products and POs), locations |
| Ledger | Receiving, issuing, returns, adjustments; stock per product **and** location; product history with filters; global movement list |
| Safety | No negative stock (even under concurrency), idempotent submissions, immutable ledger |
| Purchasing | Draft → Sent → Partially received → Received / Cancelled; multi-line orders; partial receipts, each creating its own stock movement |
| Low stock | Calculated shortage, locations, filters, search, sorting |
| Reports | Movement report (date/product/category/location/type), inventory report (as-of date, quantity per location), stock value report, charts, CSV export |
| Admin | User management (create, change role, deactivate), settings (language, password) |
| i18n | Full EN/TR UI, validation messages, toasts, dialogs, charts, dates, numbers and currency; choice persists in a cookie |

## 2. Technology

Next.js 15 (App Router, Server Actions) · React 19 · TypeScript · Tailwind CSS · Supabase (PostgreSQL, Auth, RLS, RPC) via `@supabase/ssr` · Zod · Recharts · Sonner · lucide-react · Vitest.

## 3. Requirements

* Node.js 20+ and npm
* A free Supabase project (https://supabase.com)

## 4. Installation

```bash
git clone <your-repo-url> ada-campus-stores
cd ada-campus-stores
npm install
cp .env.example .env.local      # then fill in the 3 values (section 5)
```

## 5. Environment variables

| Variable | Where to find it | Exposure |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API | public |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | same page (`anon` / publishable key) | public (safe – protected by RLS) |
| `SUPABASE_SERVICE_ROLE_KEY` | same page (`service_role` key) | **server only**, never sent to the browser; used only by the admin "Add user" action after an admin check |

`.env.local` is git-ignored. Never commit the service role key.

## 6. Supabase setup

1. Create a project. In **Authentication → Providers → Email** keep email/password enabled and **disable "Allow new users to sign up"** (accounts are created by the administrator; see Security).
2. Open **SQL Editor** and run these files **in order** (paste each, press *Run*):
   1. `supabase/migrations/0001_schema.sql` – tables, constraints, indexes
   2. `supabase/migrations/0002_functions.sql` – ledger guard trigger, audit triggers, RPC functions
   3. `supabase/migrations/0003_views.sql` – stock views and report functions
   4. `supabase/migrations/0004_rls.sql` – Row Level Security and privileges
3. **Seed (demo/dev only):** run `supabase/seed.sql`. It creates the 4 demo users, 5 categories, 5 suppliers, 5 locations, 18 products, ~45 movements, 5 purchase orders (draft, sent, partially received, received, cancelled) and a few low/out-of-stock products.
   *(The seed inserts directly into `auth.users`. If your project rejects that, create the four users in Authentication → Users, then run `update public.profiles set role = '…' where email = '…';` for each.)*
4. Using the Supabase CLI instead? Copy the four migration files into `supabase/migrations` with timestamp prefixes and run `supabase db push`; `seed.sql` is the seed file.

## 7. Commands

```bash
npm run dev         # http://localhost:3000
npm run build       # production build
npm run start       # run the production build
npm run typecheck   # tsc --noEmit
npm test            # unit tests (permissions, calculations, i18n coverage, formatting)
npm run test:db     # database tests (needs DATABASE_URL, see section 16)
```

## 8. Demo accounts (local development only – change/delete before any real use)

Password for all: `Password123!`

| Role | Email |
|---|---|
| Storekeeper | storekeeper@ada.edu.tr |
| Purchasing Officer | purchasing@ada.edu.tr |
| Manager | manager@ada.edu.tr |
| Administrator | admin@ada.edu.tr |

> **Design decision – Administrator:** the SRS allows the administrator to be the same account as the manager. We seed a *separate* `admin` account that has everything the manager has, plus user management, adjustment authorisation, master-data management and purchase-order authority. You may log in as the admin only and still cover every role's screens.

## 9. Roles and permissions

The matrix lives in `src/lib/permissions.ts` (UI + server actions) and is mirrored independently in the database (RLS policies and RPC role checks).

| Capability | Storekeeper | Purchasing | Manager | Admin |
|---|:-:|:-:|:-:|:-:|
| View dashboard, products, categories, suppliers, locations, low stock | ✓ | ✓ | ✓ | ✓ |
| View movements, product history | ✓ | – | ✓ | ✓ |
| Receive / issue / return / adjust stock | ✓ | – | – | ✓ |
| Review adjustments | – | – | ✓ | ✓ |
| Create / edit / send / cancel / receive purchase orders | – | ✓ | – | ✓ |
| View purchase orders | – | ✓ | ✓ | ✓ |
| Manage products, categories, suppliers | – | ✓ | – | ✓ |
| Manage locations | – | – | – | ✓ |
| Reports and CSV export | – | – | ✓ | ✓ |
| Users | – | – | – | ✓ |

*Interpretation:* the SRS does not say who maintains the catalog. We gave product/category/supplier maintenance to purchasing officers and admins, locations to admins, and kept managers read-focused as required.

## 10. Database schema

```
auth.users 1─1 profiles(id, name, email, role, status, created_at, updated_at)
categories 1─* products *─1 suppliers
products   1─* stock_movements *─1 locations
profiles   1─* stock_movements          (user_id = responsible user)
suppliers  1─* purchase_orders 1─* purchase_order_items *─1 products
purchase_orders 1─* purchase_order_receipts *─1 purchase_order_items
stock_movements *─0..1 purchase_orders,  *─0..1 purchase_order_receipts,  *─0..1 suppliers
stock_movements 1─0..1 adjustment_reviews
audit_logs (generic change log for master data, POs, profiles)
```

Notable constraints: unique SKU (case/space-insensitive), `minimum_stock >= 0`, `ordered_quantity > 0`, `0 <= received_quantity <= ordered_quantity`, `signed_quantity <> 0`, and a CHECK that the **sign matches the type** (RECEIPT/RETURN > 0, ISSUE < 0). Foreign keys use `ON DELETE RESTRICT` so referenced records cannot vanish. Enum values (`RECEIPT`, `DRAFT`, `admin`, …) are language-neutral codes; only their labels are translated in the UI.

**There is no stock column anywhere.** Not on `products`, not on a location table.

## 11. Inventory calculation

### The SQL (on-hand by product **and** location)

```sql
-- Recompute on-hand quantity from the ledger, per product and location
select p.sku,
       p.name,
       l.name                          as location,
       sum(m.signed_quantity)::integer as on_hand
  from public.stock_movements m
  join public.products  p on p.id = m.product_id
  join public.locations l on l.id = m.location_id
 group by p.sku, p.name, l.name
having sum(m.signed_quantity) <> 0
 order by p.sku, l.name;
```

This is exactly what the view `public.v_stock_by_location` does (`select product_id, location_id, sum(signed_quantity) …`).

### Total per product across all locations (with low-stock detection)

```sql
select p.sku, p.name,
       coalesce(sum(m.signed_quantity), 0)::integer as total_on_hand,
       p.minimum_stock,
       case when coalesce(sum(m.signed_quantity), 0) <= 0              then 'OUT_OF_STOCK'
            when coalesce(sum(m.signed_quantity), 0) < p.minimum_stock then 'LOW_STOCK'
            else 'IN_STOCK' end as stock_status
  from public.products p
  left join public.stock_movements m on m.product_id = p.id
 group by p.id
 order by p.sku;
```

Implemented as the view `public.v_product_stock` (+ `v_low_stock` for the Low Stock page).

### Why it works this way

* **Why calculate from movements?** A total is a *summary*; the movements are the *facts*. When the count is wrong you can list the movements and see which delivery, issue, return or adjustment explains the gap. A stored total can only tell you *that* it is wrong.
* **Why never edit a total?** An edit erases the evidence and creates a number nothing can explain. The product form has no quantity field, and the database has nowhere to put one. Mistakes are corrected with a new **ADJUSTMENT** movement.
* **Signed quantities.** The movement *type* decides the sign once, when it is posted: RECEIPT +, RETURN +, ISSUE −, ADJUSTMENT either (user picks increase/decrease). A CHECK constraint keeps type and sign consistent. Example: `100 + 50 − 30 + 5 − 2 = 123`.
* **Locations.** Every movement belongs to exactly one location, so grouping by `(product_id, location_id)` gives per-location stock and grouping by `product_id` alone gives the total. An issue is validated against the **selected location**, not the total.
* **Low stock.** A product is *low* when `total < minimum_stock` and *out of stock* when `total <= 0`; the shortage is `minimum_stock − total`.

## 12. Stock movement rules

| Action | Type | Effect | Required |
|---|---|---|---|
| Receive stock | RECEIPT | + | product, location, quantity > 0 |
| Issue stock | ISSUE | − | + department/recipient; **rejected if > available at that location** |
| Record return | RETURN | + | + reason (original issue untouched) |
| Adjust | ADJUSTMENT | ± | + direction and reason |

* The ledger is **append-only**: a database trigger rejects `UPDATE`, `DELETE` and `TRUNCATE` for everyone, including the table owner.
* The timestamp is set by the database (`now()`), not the browser; the user is taken from the session, not the form.
* **Concurrency:** every insert takes a transaction-scoped advisory lock on `(product, location)` inside a `BEFORE INSERT` trigger, re-sums the stock under the lock and raises `INSUFFICIENT_STOCK` if the result would be negative. Two simultaneous issues are therefore serialised; the second sees the first one's effect. Because it is a trigger, the invariant holds even for code paths that bypass the RPC.
* **Duplicate submissions:** every form carries a UUID idempotency key (`stock_movements.idempotency_key` is unique). Double-clicks, retries and refreshes create one movement.

## 13. Purchase order workflow

`DRAFT → SENT → PARTIALLY_RECEIVED → RECEIVED`, or `CANCELLED` from `DRAFT`/`SENT`.

1. **Draft** – a purchasing officer/admin picks a supplier and adds any number of products with quantity and unit cost; the total is computed. Lines can be added/removed and everything edited while in draft. *No stock effect.*
2. **Sent** – "Mark as sent" locks the order (**controlled-change rule:** original details are immutable after sending; the only allowed changes are receiving goods or cancelling an order with nothing received). *No stock effect.*
3. **Receiving** – see below. 
4. **Cancelled** – only from draft/sent, never once something was received.

PO numbers are generated by the database (`PO-2026-0001`, …).

## 14. Partial receipt workflow

Example: order 100 boxes of gloves.

| Delivery | Ordered | Previously received | New | Remaining | Status | Stock movement |
|---|---:|---:|---:|---:|---|---:|
| 1st | 100 | 0 | 40 | 60 | PARTIALLY_RECEIVED | +40 |
| 2nd | 100 | 40 | 35 | 25 | PARTIALLY_RECEIVED | +35 |
| 3rd | 100 | 75 | 25 | 0 | RECEIVED | +25 |

The RPC `receive_purchase_order_items` runs in **one transaction**: it locks the PO row and each item row, rejects any line larger than `ordered − received` (`EXCEEDS_REMAINING` – no over-receiving policy), writes a row to `purchase_order_receipts` (who, when, where, how many, notes), inserts a linked RECEIPT movement per line, updates `received_quantity`, then recalculates the PO status. Concurrent receipts cannot exceed the remaining quantity. Over-receiving is intentionally **not** supported.

## 15. Adjustments: permissions and traceability

* **Posting:** storekeepers and administrators. **Reviewing:** managers and administrators (approve or flag). 
* **Design decision:** the SRS says that *if* approval exists, only posted adjustments may affect stock. We chose the simpler "post immediately, review afterwards" model: an adjustment is posted (and affects stock) at once, and a *review* record (`adjustment_reviews`: reviewer, status, time) is attached later. The Adjustments page shows reviewed vs. awaiting-review adjustments. A flagged adjustment is corrected with another adjustment – never by editing.
* **Traceability:** each adjustment stores who, when, which product, which location, the signed change, the reason, and keeps its original movement row forever (immutable). The 14-vs-9 example is one ADJUSTMENT of −5 with the reason "Physical count: system 14, shelf 9" (it is in the seed data).

## 16. Testing

```bash
npm test          # 17 unit tests, no database needed
npm run test:db   # 22 database tests (business rules, concurrency, RLS)
```

`test:db` runs against **any PostgreSQL that has the migrations and `seed.sql` applied**, as a superuser, set `DATABASE_URL`. On plain PostgreSQL first run `tests/db/auth-shim.sql`, which stands in for Supabase's `auth` schema (not needed on a Supabase local stack).

What is covered: product creation and duplicate-SKU rejection; receive/issue/return/adjust arithmetic (`100+50−30+5−2 = 123`); per-location stock; issue > available rejected; **10 simultaneous issues of 3 against 20 in stock → exactly 6 succeed, stock never negative**; idempotency; ledger immutability; sign/type constraint; low-stock detection; PO creation, editing, sending, partial receipts (40/35/25), status transitions, over-receipt rejection, **concurrent receipts cannot exceed the order**, duplicate receipt batch is a no-op; unauthorised roles cannot create POs, adjust, or write tables directly; storekeepers cannot read POs; inactive users lose access; only admins change roles; seed sanity. Unit tests also verify **TR/EN translation coverage** (identical keys, matching placeholders, every key used in code exists, every SQL error code is translated).

Manual checklist for items that need a browser (persistence after refresh/server restart is guaranteed by Supabase; language by cookie): switch EN↔TR on every page, refresh, and confirm the choice and session survive.

## 17. Security considerations

* **Defence in depth.** Server Actions authorise with `authorize(permission)`; Row Level Security restricts every table; ledger and PO writes are only possible through `SECURITY DEFINER` RPCs that check the caller's role (`auth.uid()` → `profiles.role`). Direct table inserts from a logged-in user are blocked (no INSERT policy, privileges revoked). Calling an action or RPC directly as the wrong role returns `FORBIDDEN`.
* **Keys.** Only the anon key reaches the browser. The service-role key is read only in `createServiceClient()` (server) and only after an admin check. 
* **Sign-ups.** The profile trigger always creates `storekeeper` accounts and ignores any role sent in metadata; disable public sign-ups in Supabase (section 6) so only admins create users.
* **Sessions.** `middleware.ts` refreshes the Supabase session cookie and redirects anonymous users; pages call `auth.getUser()` (token verified with Supabase) rather than trusting the cookie. Deactivated users are rejected at login and lose all RLS access immediately.
* **Input.** Zod validation on the server for every action; PostgREST filter input is sanitised; CSV export neutralises spreadsheet-formula injection.
* The seed password is for local demos only.

## 18. Internationalization (TR / EN)

* Dictionaries: `src/i18n/en.ts` and `src/i18n/tr.ts` (typed so TR must have exactly EN's keys). UI code uses keys only – `t('nav.dashboard')` → *Dashboard* / *Kontrol Paneli*.
* Locale is stored in the `lang` cookie (default `en`, one year). Server components read it; client components get it from `I18nProvider`.
* **To change the language:** click **EN / TR** in the top bar (or on the login page, or in Settings). The page re-renders in place via `router.refresh()`, so the session and form state are untouched.
* Dates, numbers and currency use `Intl` with `en-US` / `tr-TR`; currency is TRY. Dates display in Europe/Istanbul time.
* The database never stores translated text: movement types, statuses and roles are codes, and SQL errors are codes (`INSUFFICIENT_STOCK`) translated in the UI.
* To add a string: add the key to `en.ts` and `tr.ts`; `npm test` fails if one is missing.

## 19. Project structure

```
supabase/
  migrations/0001_schema.sql … 0004_rls.sql
  seed.sql
src/
  middleware.ts                  session refresh + route gate
  lib/        permissions.ts domain.ts actions.ts auth.ts format.ts reports.ts supabase/server.ts
  i18n/       en.ts tr.ts dictionaries.ts server.ts client.tsx
  components/ ui.tsx AppShell FormDialog ConfirmAction StockForm StockPage PoForm PoReceiveForm MovementsTable charts…
  app/
    login/  actions/ (catalog, stock, po, users, locale)
    (app)/  dashboard products categories suppliers locations movements receiving issuing
            returns adjustments low-stock purchase-orders reports users settings
    reports/export/route.ts      CSV
tests/ unit/  db/
```

## 20. Known limitations

* PostgREST on Supabase returns at most **1000 rows per request** by default. Lists are paginated; the Inventory / Stock Value reports read up to 1000 active products, and CSV export pages through up to 20 000 movements. Raise the project's "Max rows" or move to SQL views if you outgrow this.
* The **as-of date** in Inventory/Value reports recomputes *quantities* historically but values them at the *current* unit cost.
* Stock-value reports use `products.unit_cost`; there is no costing-method (FIFO/average) support.
* Adjustments are post-then-review, not approve-then-post (see section 15).
* No over-receiving, no multi-currency, no barcode scanning, no email notifications, no password-reset page (use Supabase's dashboard).
* Product search is substring (`ilike`) on SKU and name.
