-- =====================================================================
-- Ada Campus Stores - 0004 Row Level Security
-- Reads: any active signed-in user (finer page-level limits in the app).
-- Master-data writes: policy-checked.  Ledger / PO writes: ONLY through
-- the SECURITY DEFINER RPCs in 0002 (no INSERT/UPDATE/DELETE policies).
-- =====================================================================
alter table public.profiles                enable row level security;
alter table public.categories              enable row level security;
alter table public.suppliers               enable row level security;
alter table public.locations               enable row level security;
alter table public.products                enable row level security;
alter table public.stock_movements         enable row level security;
alter table public.purchase_orders         enable row level security;
alter table public.purchase_order_items    enable row level security;
alter table public.purchase_order_receipts enable row level security;
alter table public.adjustment_reviews      enable row level security;
alter table public.audit_logs              enable row level security;

-- profiles
create policy profiles_select on public.profiles for select to authenticated
  using (public.app_role() is not null or id = auth.uid());
create policy profiles_update_admin on public.profiles for update to authenticated
  using (public.app_role() = 'admin') with check (public.app_role() = 'admin');

-- master data: read
create policy categories_select on public.categories for select to authenticated using (public.app_role() is not null);
create policy suppliers_select  on public.suppliers  for select to authenticated using (public.app_role() is not null);
create policy locations_select  on public.locations  for select to authenticated using (public.app_role() is not null);
create policy products_select   on public.products   for select to authenticated using (public.app_role() is not null);

-- master data: write
create policy categories_write on public.categories for all to authenticated
  using (public.app_role() in ('admin','purchasing_officer')) with check (public.app_role() in ('admin','purchasing_officer'));
create policy suppliers_write on public.suppliers for all to authenticated
  using (public.app_role() in ('admin','purchasing_officer')) with check (public.app_role() in ('admin','purchasing_officer'));
create policy products_write on public.products for all to authenticated
  using (public.app_role() in ('admin','purchasing_officer')) with check (public.app_role() in ('admin','purchasing_officer'));
create policy locations_write on public.locations for all to authenticated
  using (public.app_role() = 'admin') with check (public.app_role() = 'admin');

-- ledger: read only
create policy movements_select on public.stock_movements for select to authenticated using (public.app_role() is not null);
create policy adjrev_select    on public.adjustment_reviews for select to authenticated using (public.app_role() is not null);

-- purchasing: storekeepers cannot see purchase orders
create policy po_select  on public.purchase_orders         for select to authenticated using (public.app_role() in ('purchasing_officer','manager','admin'));
create policy poi_select on public.purchase_order_items    for select to authenticated using (public.app_role() in ('purchasing_officer','manager','admin'));
create policy por_select on public.purchase_order_receipts for select to authenticated using (public.app_role() in ('purchasing_officer','manager','admin'));

create policy audit_select on public.audit_logs for select to authenticated using (public.app_role() in ('manager','admin'));

-- Table privileges (RLS policies above decide which rows). Explicit so the
-- migration also works on plain PostgreSQL.
grant usage on schema public to authenticated;
grant select on all tables in schema public to authenticated;
grant insert, update, delete on public.categories, public.suppliers, public.locations, public.products to authenticated;
grant update on public.profiles to authenticated;

-- Defence in depth: strip privileges that RLS policies already withhold.
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke insert, update, delete, truncate on
  public.stock_movements, public.purchase_orders, public.purchase_order_items,
  public.purchase_order_receipts, public.adjustment_reviews, public.audit_logs
  from authenticated;
revoke insert, delete, truncate on public.profiles from authenticated;
grant select on public.v_stock_by_location, public.v_product_stock, public.v_low_stock, public.v_purchase_orders to authenticated;
