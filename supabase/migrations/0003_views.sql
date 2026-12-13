-- =====================================================================
-- Ada Campus Stores - 0003 stock views (the single source of truth)
-- security_invoker = true so Row Level Security of the caller applies.
-- =====================================================================

-- On-hand quantity per product AND location, recomputed from the ledger.
create or replace view public.v_stock_by_location with (security_invoker = true) as
select m.product_id,
       m.location_id,
       sum(m.signed_quantity)::integer as on_hand
  from public.stock_movements m
 group by m.product_id, m.location_id;

-- Total on-hand per product across all locations (+ status and value).
create or replace view public.v_product_stock with (security_invoker = true) as
select p.id            as product_id,
       p.sku, p.name, p.description, p.category_id, p.supplier_id, p.unit,
       p.minimum_stock, p.unit_cost, p.status, p.created_at, p.updated_at,
       c.name  as category_name,
       sp.name as supplier_name,
       coalesce(s.total, 0)::integer as total_on_hand,
       case when coalesce(s.total, 0) <= 0                then 'OUT_OF_STOCK'
            when coalesce(s.total, 0) < p.minimum_stock   then 'LOW_STOCK'
            else 'IN_STOCK' end                             as stock_status,
       greatest(p.minimum_stock - coalesce(s.total, 0), 0)::integer as shortage,
       (coalesce(s.total, 0) * coalesce(p.unit_cost, 0))::numeric(14,2) as stock_value
  from public.products p
  join public.categories c on c.id = p.category_id
  left join public.suppliers sp on sp.id = p.supplier_id
  left join (select product_id, sum(signed_quantity) as total
               from public.stock_movements group by product_id) s on s.product_id = p.id;

create or replace view public.v_low_stock with (security_invoker = true) as
select ps.*,
       coalesce((select jsonb_agg(jsonb_build_object('location', l.name, 'on_hand', sl.on_hand) order by l.name)
                   from public.v_stock_by_location sl
                   join public.locations l on l.id = sl.location_id
                  where sl.product_id = ps.product_id and sl.on_hand <> 0), '[]'::jsonb) as locations
  from public.v_product_stock ps
 where ps.stock_status <> 'IN_STOCK' and ps.status = 'active';

create or replace view public.v_purchase_orders with (security_invoker = true) as
select po.*,
       s.name  as supplier_name,
       pr.name as created_by_name,
       coalesce(t.total_amount, 0)::numeric(14,2) as total_amount,
       coalesce(t.ordered_qty, 0)::integer  as ordered_qty,
       coalesce(t.received_qty, 0)::integer as received_qty
  from public.purchase_orders po
  join public.suppliers s  on s.id  = po.supplier_id
  join public.profiles  pr on pr.id = po.created_by
  left join (select purchase_order_id,
                    sum(ordered_quantity * unit_cost) as total_amount,
                    sum(ordered_quantity) as ordered_qty,
                    sum(received_quantity) as received_qty
               from public.purchase_order_items group by purchase_order_id) t
         on t.purchase_order_id = po.id;

-- ------------------------------------------- dashboard / report helpers
create or replace function public.rpc_dashboard_summary()
returns table (total_products int, total_categories int, total_suppliers int, total_units bigint,
               low_stock int, out_of_stock int, pending_pos int, inventory_value numeric)
language sql stable security invoker set search_path = public as $$
  select (select count(*)::int from products where status = 'active'),
         (select count(*)::int from categories),
         (select count(*)::int from suppliers where status = 'active'),
         coalesce((select sum(total_on_hand) from v_product_stock where status = 'active'), 0)::bigint,
         (select count(*)::int from v_product_stock where status = 'active' and stock_status = 'LOW_STOCK'),
         (select count(*)::int from v_product_stock where status = 'active' and stock_status = 'OUT_OF_STOCK'),
         (select count(*)::int from purchase_orders where status in ('SENT','PARTIALLY_RECEIVED')),
         coalesce((select sum(stock_value) from v_product_stock where status = 'active'), 0)
$$;

create or replace function public.rpc_stock_by_category()
returns table (category_id uuid, category_name text, units bigint, value numeric, products int)
language sql stable security invoker set search_path = public as $$
  select category_id, category_name, sum(total_on_hand)::bigint, sum(stock_value), count(*)::int
    from v_product_stock where status = 'active'
   group by category_id, category_name order by category_name
$$;

revoke all on function public.rpc_dashboard_summary() from public, anon;
revoke all on function public.rpc_stock_by_category() from public, anon;
grant execute on function public.rpc_dashboard_summary() to authenticated;
grant execute on function public.rpc_stock_by_category() to authenticated;

-- Point-in-time stock: on-hand per product and location as of the END of p_date
-- (NULL = now). Used by the Inventory and Stock Value reports.
create or replace function public.rpc_stock_as_of(p_date date default null)
returns table (product_id uuid, location_id uuid, on_hand bigint)
language sql stable security invoker set search_path = public as $$
  select m.product_id, m.location_id, sum(m.signed_quantity)::bigint
    from stock_movements m
   where p_date is null or m.created_at < (p_date + 1)::timestamptz
   group by m.product_id, m.location_id
  having sum(m.signed_quantity) <> 0
$$;
revoke all on function public.rpc_stock_as_of(date) from public, anon;
grant execute on function public.rpc_stock_as_of(date) to authenticated;
