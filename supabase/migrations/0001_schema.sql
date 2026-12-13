-- =====================================================================
-- Ada Campus Stores - 0001 schema
-- Enumerations are stored as language-neutral text codes with CHECK
-- constraints. They are NEVER translated in the database; the UI maps
-- codes to Turkish / English labels.
-- =====================================================================
create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- profiles
create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  name        text not null check (length(btrim(name)) > 0),
  email       text not null,
  role        text not null default 'storekeeper'
              check (role in ('storekeeper','purchasing_officer','manager','admin')),
  status      text not null default 'active' check (status in ('active','inactive')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- -------------------------------------------------------------- categories
create table public.categories (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (length(btrim(name)) > 0),
  description text,
  created_at  timestamptz not null default now()
);
create unique index categories_name_uq on public.categories (lower(name));

-- --------------------------------------------------------------- suppliers
create table public.suppliers (
  id             uuid primary key default gen_random_uuid(),
  name           text not null check (length(btrim(name)) > 0),
  contact_person text,
  email          text,
  phone          text,
  address        text,
  notes          text,
  status         text not null default 'active' check (status in ('active','inactive')),
  created_at     timestamptz not null default now()
);
create unique index suppliers_name_uq on public.suppliers (lower(name));

-- --------------------------------------------------------------- locations
create table public.locations (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (length(btrim(name)) > 0),
  description text,
  status      text not null default 'active' check (status in ('active','inactive')),
  created_at  timestamptz not null default now()
);
create unique index locations_name_uq on public.locations (lower(name));

-- ---------------------------------------------------------------- products
-- NOTE: there is intentionally NO quantity / stock column on products.
create table public.products (
  id            uuid primary key default gen_random_uuid(),
  sku           text not null check (length(btrim(sku)) > 0),
  name          text not null check (length(btrim(name)) > 0),
  description   text,
  category_id   uuid not null references public.categories(id) on delete restrict,
  supplier_id   uuid references public.suppliers(id) on delete restrict,
  unit          text not null default 'pcs',
  minimum_stock integer not null default 0 check (minimum_stock >= 0),
  unit_cost     numeric(12,2) check (unit_cost is null or unit_cost >= 0),
  status        text not null default 'active' check (status in ('active','inactive')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create unique index products_sku_uq on public.products (upper(btrim(sku)));
create index products_category_idx on public.products (category_id);
create index products_supplier_idx on public.products (supplier_id);

-- --------------------------------------------------------- purchase orders
create sequence public.po_number_seq start 1;

create table public.purchase_orders (
  id                     uuid primary key default gen_random_uuid(),
  po_number              text not null unique
                         default ('PO-' || to_char(now(),'YYYY') || '-' || lpad(nextval('public.po_number_seq')::text, 4, '0')),
  supplier_id            uuid not null references public.suppliers(id) on delete restrict,
  status                 text not null default 'DRAFT'
                         check (status in ('DRAFT','SENT','PARTIALLY_RECEIVED','RECEIVED','CANCELLED')),
  order_date             date not null default current_date,
  expected_delivery_date date,
  notes                  text,
  created_by             uuid not null references public.profiles(id) on delete restrict,
  sent_at                timestamptz,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);
create index po_supplier_idx on public.purchase_orders (supplier_id);
create index po_status_idx on public.purchase_orders (status);

create table public.purchase_order_items (
  id                uuid primary key default gen_random_uuid(),
  purchase_order_id uuid not null references public.purchase_orders(id) on delete cascade,
  product_id        uuid not null references public.products(id) on delete restrict,
  ordered_quantity  integer not null check (ordered_quantity > 0),
  unit_cost         numeric(12,2) not null check (unit_cost >= 0),
  received_quantity integer not null default 0,
  constraint poi_received_range check (received_quantity >= 0 and received_quantity <= ordered_quantity),
  constraint poi_unique_product unique (purchase_order_id, product_id)
);
create index poi_product_idx on public.purchase_order_items (product_id);

-- Receipt ledger: one row per delivery line. Append-only.
create table public.purchase_order_receipts (
  id                 uuid primary key default gen_random_uuid(),
  purchase_order_id  uuid not null references public.purchase_orders(id) on delete restrict,
  po_item_id         uuid not null references public.purchase_order_items(id) on delete restrict,
  product_id         uuid not null references public.products(id) on delete restrict,
  quantity           integer not null check (quantity > 0),
  location_id        uuid not null references public.locations(id) on delete restrict,
  received_by        uuid not null references public.profiles(id) on delete restrict,
  received_at        timestamptz not null default now(),
  notes              text,
  batch_key          uuid
);
create index por_po_idx on public.purchase_order_receipts (purchase_order_id);
create index por_batch_idx on public.purchase_order_receipts (batch_key) where batch_key is not null;

-- ----------------------------------------------------------- stock ledger
create table public.stock_movements (
  id                uuid primary key default gen_random_uuid(),
  product_id        uuid not null references public.products(id) on delete restrict,
  location_id       uuid not null references public.locations(id) on delete restrict,
  user_id           uuid not null references public.profiles(id) on delete restrict,
  movement_type     text not null check (movement_type in ('RECEIPT','ISSUE','RETURN','ADJUSTMENT')),
  signed_quantity   integer not null check (signed_quantity <> 0),
  reason            text,
  reference         text,
  department        text,
  supplier_id       uuid references public.suppliers(id) on delete restrict,
  unit_cost         numeric(12,2) check (unit_cost is null or unit_cost >= 0),
  purchase_order_id uuid references public.purchase_orders(id) on delete restrict,
  receipt_id        uuid references public.purchase_order_receipts(id) on delete restrict,
  idempotency_key   uuid unique,
  created_at        timestamptz not null default now(),
  -- the sign of the quantity must agree with the movement type
  constraint movement_sign_matches_type check (
       (movement_type = 'RECEIPT'    and signed_quantity > 0)
    or (movement_type = 'RETURN'     and signed_quantity > 0)
    or (movement_type = 'ISSUE'      and signed_quantity < 0)
    or (movement_type = 'ADJUSTMENT' and signed_quantity <> 0)
  )
);
create index sm_product_loc_idx on public.stock_movements (product_id, location_id);
create index sm_created_idx on public.stock_movements (created_at desc);
create index sm_type_idx on public.stock_movements (movement_type);
create index sm_user_idx on public.stock_movements (user_id);
create index sm_po_idx on public.stock_movements (purchase_order_id) where purchase_order_id is not null;

-- Manager review of adjustments (adjustments post immediately; review is a
-- separate, additive record - see README "Adjustment permissions").
create table public.adjustment_reviews (
  movement_id uuid primary key references public.stock_movements(id) on delete restrict,
  reviewer_id uuid not null references public.profiles(id) on delete restrict,
  status      text not null check (status in ('APPROVED','FLAGGED')),
  note        text,
  reviewed_at timestamptz not null default now()
);

-- ------------------------------------------------------------- audit log
create table public.audit_logs (
  id         bigint generated always as identity primary key,
  user_id    uuid,
  action     text not null,
  entity     text not null,
  entity_id  text,
  details    jsonb,
  created_at timestamptz not null default now()
);
create index audit_entity_idx on public.audit_logs (entity, created_at desc);
