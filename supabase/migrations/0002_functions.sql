-- =====================================================================
-- Ada Campus Stores - 0002 functions, triggers, RPCs
-- Business errors are raised as plain codes (e.g. 'INSUFFICIENT_STOCK').
-- The Next.js app translates these codes to Turkish / English.
-- =====================================================================

-- ------------------------------------------------------------ helpers
create or replace function public.app_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid() and status = 'active'
$$;

create or replace function public.app_require(p_roles text[]) returns void
language plpgsql stable security definer set search_path = public as $$
declare r text := public.app_role();
begin
  if r is null or not (r = any (p_roles)) then
    raise exception 'FORBIDDEN';
  end if;
end $$;

create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

create trigger trg_profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();
create trigger trg_products_touch before update on public.products
  for each row execute function public.touch_updated_at();
create trigger trg_po_touch before update on public.purchase_orders
  for each row execute function public.touch_updated_at();

-- ----------------------------------------------- profile auto-creation
-- SECURITY: role is deliberately NOT read from user metadata (anyone can
-- send metadata on sign-up). New accounts are always storekeeper; admins
-- promote them from the Users page. Disable public sign-ups as well.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name, email)
  values (new.id,
          coalesce(nullif(btrim(new.raw_user_meta_data->>'name'), ''), split_part(new.email,'@',1)),
          new.email)
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ------------------------------------------------------------ audit
create or replace function public.audit_row() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_old jsonb; v_new jsonb; v_id text;
begin
  if tg_op = 'DELETE' then v_old := to_jsonb(old); v_id := v_old->>'id';
  elsif tg_op = 'UPDATE' then v_old := to_jsonb(old); v_new := to_jsonb(new); v_id := v_new->>'id';
  else v_new := to_jsonb(new); v_id := v_new->>'id'; end if;
  insert into public.audit_logs (user_id, action, entity, entity_id, details)
  values (auth.uid(), tg_op, tg_table_name, v_id, jsonb_build_object('old', v_old, 'new', v_new));
  return null;
end $$;

create trigger audit_products   after insert or update or delete on public.products         for each row execute function public.audit_row();
create trigger audit_categories after insert or update or delete on public.categories       for each row execute function public.audit_row();
create trigger audit_suppliers  after insert or update or delete on public.suppliers        for each row execute function public.audit_row();
create trigger audit_locations  after insert or update or delete on public.locations        for each row execute function public.audit_row();
create trigger audit_pos        after insert or update or delete on public.purchase_orders  for each row execute function public.audit_row();
create trigger audit_profiles   after update or delete on public.profiles                   for each row execute function public.audit_row();

-- ---------------------------------------------------------- ledger guard
-- 1. The ledger is append-only: UPDATE / DELETE / TRUNCATE are rejected.
-- 2. Every insert serialises on an advisory lock for (product, location)
--    and refuses a negative result. This makes "no negative stock" a
--    database invariant that holds even under concurrent requests and even
--    if some future code path inserts movements directly.
create or replace function public.stock_movements_guard() returns trigger
language plpgsql as $$
declare v_on_hand bigint;
begin
  if tg_op in ('UPDATE','DELETE') then
    raise exception 'LEDGER_IMMUTABLE';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(new.product_id::text || ':' || new.location_id::text, 0));

  if new.signed_quantity < 0 then
    select coalesce(sum(signed_quantity), 0) into v_on_hand
      from public.stock_movements
     where product_id = new.product_id and location_id = new.location_id;
    if v_on_hand + new.signed_quantity < 0 then
      raise exception 'INSUFFICIENT_STOCK';
    end if;
  end if;
  return new;
end $$;

create trigger trg_sm_insert_guard before insert on public.stock_movements
  for each row execute function public.stock_movements_guard();
create trigger trg_sm_immutable before update or delete on public.stock_movements
  for each row execute function public.stock_movements_guard();

create or replace function public.stock_movements_no_truncate() returns trigger
language plpgsql as $$ begin raise exception 'LEDGER_IMMUTABLE'; end $$;
create trigger trg_sm_no_truncate before truncate on public.stock_movements
  for each statement execute function public.stock_movements_no_truncate();

-- Receipts and reviews are append-only too.
create trigger trg_por_immutable before update or delete on public.purchase_order_receipts
  for each row execute function public.stock_movements_guard();
create trigger trg_adjrev_immutable before update or delete on public.adjustment_reviews
  for each row execute function public.stock_movements_guard();

-- ------------------------------------------------- post_stock_movement
create or replace function public.post_stock_movement(
  p_type            text,
  p_product         uuid,
  p_location        uuid,
  p_quantity        integer,
  p_direction       text default null,      -- ADJUSTMENT only: INCREASE | DECREASE
  p_reason          text default null,
  p_reference       text default null,
  p_department      text default null,
  p_unit_cost       numeric default null,
  p_idempotency_key uuid default null,
  p_supplier        uuid default null       -- RECEIPT only (optional)
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_uid    uuid := auth.uid();
  v_signed integer;
  v_id     uuid;
begin
  perform public.app_require(array['storekeeper','admin']);

  if p_type not in ('RECEIPT','ISSUE','RETURN','ADJUSTMENT') then raise exception 'INVALID_TYPE'; end if;
  if p_quantity is null or p_quantity <= 0 then raise exception 'INVALID_QUANTITY'; end if;
  if not exists (select 1 from products  where id = p_product  and status = 'active') then raise exception 'INVALID_PRODUCT'; end if;
  if not exists (select 1 from locations where id = p_location and status = 'active') then raise exception 'INVALID_LOCATION'; end if;

  if p_type = 'ISSUE' and btrim(coalesce(p_department,'')) = '' then raise exception 'RECIPIENT_REQUIRED'; end if;
  if p_type in ('RETURN','ADJUSTMENT') and btrim(coalesce(p_reason,'')) = '' then raise exception 'REASON_REQUIRED'; end if;

  if p_type = 'ADJUSTMENT' then
    if p_direction not in ('INCREASE','DECREASE') then raise exception 'INVALID_DIRECTION'; end if;
    v_signed := case when p_direction = 'INCREASE' then p_quantity else -p_quantity end;
  elsif p_type in ('RECEIPT','RETURN') then v_signed := p_quantity;
  else v_signed := -p_quantity; end if;

  -- Repeated submissions with the same key return the original movement.
  if p_idempotency_key is not null then
    select id into v_id from stock_movements where idempotency_key = p_idempotency_key;
    if found then return v_id; end if;
  end if;

  insert into stock_movements (product_id, location_id, user_id, movement_type, signed_quantity,
                               reason, reference, department, supplier_id, unit_cost, idempotency_key)
  values (p_product, p_location, v_uid, p_type, v_signed,
          nullif(btrim(p_reason),''), nullif(btrim(p_reference),''), nullif(btrim(p_department),''),
          case when p_type = 'RECEIPT' then p_supplier end,
          case when p_type = 'RECEIPT' then p_unit_cost end, p_idempotency_key)
  on conflict (idempotency_key) do nothing
  returning id into v_id;

  if v_id is null then  -- lost a race against an identical concurrent submission
    select id into v_id from stock_movements where idempotency_key = p_idempotency_key;
  end if;
  return v_id;
end $$;

-- ------------------------------------------------ review_adjustment
create or replace function public.review_adjustment(p_movement uuid, p_status text, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.app_require(array['manager','admin']);
  if p_status not in ('APPROVED','FLAGGED') then raise exception 'INVALID_STATUS'; end if;
  if not exists (select 1 from stock_movements where id = p_movement and movement_type = 'ADJUSTMENT') then
    raise exception 'INVALID_MOVEMENT';
  end if;
  if exists (select 1 from adjustment_reviews where movement_id = p_movement) then
    raise exception 'ALREADY_REVIEWED';
  end if;
  insert into adjustment_reviews (movement_id, reviewer_id, status, note)
  values (p_movement, auth.uid(), p_status, nullif(btrim(p_note),''));
end $$;

-- ------------------------------------------------ purchase order RPCs
create or replace function public.save_purchase_order(
  p_id       uuid,
  p_supplier uuid,
  p_expected date,
  p_notes    text,
  p_items    jsonb          -- [{ "product_id": "...", "quantity": 10, "unit_cost": 1.5 }]
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid := p_id;
  v_status text;
  v_item jsonb;
  v_n int;
begin
  perform public.app_require(array['purchasing_officer','admin']);

  if not exists (select 1 from suppliers where id = p_supplier and status = 'active') then raise exception 'INVALID_SUPPLIER'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'PO_NO_ITEMS'; end if;

  select count(distinct e->>'product_id') into v_n from jsonb_array_elements(p_items) e;
  if v_n <> jsonb_array_length(p_items) then raise exception 'DUPLICATE_PRODUCT'; end if;

  if v_id is null then
    insert into purchase_orders (supplier_id, expected_delivery_date, notes, created_by)
    values (p_supplier, p_expected, nullif(btrim(p_notes),''), auth.uid())
    returning id into v_id;
  else
    select status into v_status from purchase_orders where id = v_id for update;
    if not found then raise exception 'PO_NOT_FOUND'; end if;
    if v_status <> 'DRAFT' then raise exception 'PO_NOT_EDITABLE'; end if;
    update purchase_orders
       set supplier_id = p_supplier, expected_delivery_date = p_expected, notes = nullif(btrim(p_notes),'')
     where id = v_id;
    delete from purchase_order_items where purchase_order_id = v_id;   -- drafts only
  end if;

  for v_item in select * from jsonb_array_elements(p_items) loop
    if coalesce((v_item->>'quantity')::int, 0) <= 0 then raise exception 'INVALID_QUANTITY'; end if;
    if coalesce((v_item->>'unit_cost')::numeric, -1) < 0 then raise exception 'INVALID_COST'; end if;
    if not exists (select 1 from products where id = (v_item->>'product_id')::uuid and status = 'active') then
      raise exception 'INVALID_PRODUCT';
    end if;
    insert into purchase_order_items (purchase_order_id, product_id, ordered_quantity, unit_cost)
    values (v_id, (v_item->>'product_id')::uuid, (v_item->>'quantity')::int, (v_item->>'unit_cost')::numeric);
  end loop;

  return v_id;
end $$;

create or replace function public.send_purchase_order(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_status text;
begin
  perform public.app_require(array['purchasing_officer','admin']);
  select status into v_status from purchase_orders where id = p_id for update;
  if not found then raise exception 'PO_NOT_FOUND'; end if;
  if v_status <> 'DRAFT' then raise exception 'PO_NOT_EDITABLE'; end if;
  if not exists (select 1 from purchase_order_items where purchase_order_id = p_id) then raise exception 'PO_NO_ITEMS'; end if;
  update purchase_orders set status = 'SENT', sent_at = now() where id = p_id;
end $$;

-- Controlled workflow after SENT: the order can no longer be edited; it can
-- only be cancelled while nothing has been received yet.
create or replace function public.cancel_purchase_order(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_status text;
begin
  perform public.app_require(array['purchasing_officer','admin']);
  select status into v_status from purchase_orders where id = p_id for update;
  if not found then raise exception 'PO_NOT_FOUND'; end if;
  if v_status not in ('DRAFT','SENT') then raise exception 'PO_NOT_CANCELLABLE'; end if;
  update purchase_orders set status = 'CANCELLED' where id = p_id;
end $$;

create or replace function public.receive_purchase_order_items(
  p_po              uuid,
  p_location        uuid,
  p_items           jsonb,            -- [{ "item_id": "...", "quantity": 40 }]
  p_notes           text default null,
  p_idempotency_key uuid default null
) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_uid    uuid := auth.uid();
  v_po     purchase_orders%rowtype;
  v_line   jsonb;
  v_item   purchase_order_items%rowtype;
  v_qty    int;
  v_rcpt   uuid;
  v_open   int;
  v_recv   int;
begin
  perform public.app_require(array['purchasing_officer','admin']);

  -- Lock the PO header: concurrent receipts for one order are serialised.
  select * into v_po from purchase_orders where id = p_po for update;
  if not found then raise exception 'PO_NOT_FOUND'; end if;

  -- Duplicate submission of the same batch is a no-op.
  if p_idempotency_key is not null and exists (select 1 from purchase_order_receipts where batch_key = p_idempotency_key) then
    return;
  end if;

  if v_po.status not in ('SENT','PARTIALLY_RECEIVED') then raise exception 'PO_NOT_RECEIVABLE'; end if;
  if not exists (select 1 from locations where id = p_location and status = 'active') then raise exception 'INVALID_LOCATION'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'INVALID_QUANTITY'; end if;

  for v_line in select * from jsonb_array_elements(p_items) loop
    v_qty := coalesce((v_line->>'quantity')::int, 0);
    if v_qty <= 0 then raise exception 'INVALID_QUANTITY'; end if;

    select * into v_item from purchase_order_items
     where id = (v_line->>'item_id')::uuid and purchase_order_id = p_po for update;
    if not found then raise exception 'INVALID_ITEM'; end if;

    if v_qty > v_item.ordered_quantity - v_item.received_quantity then
      raise exception 'EXCEEDS_REMAINING';
    end if;

    insert into purchase_order_receipts (purchase_order_id, po_item_id, product_id, quantity, location_id, received_by, notes, batch_key)
    values (p_po, v_item.id, v_item.product_id, v_qty, p_location, v_uid, nullif(btrim(p_notes),''), p_idempotency_key)
    returning id into v_rcpt;

    -- One RECEIPT movement per delivery line: +qty, linked to PO and receipt.
    insert into stock_movements (product_id, location_id, user_id, movement_type, signed_quantity,
                                 reason, reference, unit_cost, purchase_order_id, receipt_id)
    values (v_item.product_id, p_location, v_uid, 'RECEIPT', v_qty,
            coalesce(nullif(btrim(p_notes),''), 'PO receipt'), v_po.po_number, v_item.unit_cost, p_po, v_rcpt);

    update purchase_order_items set received_quantity = received_quantity + v_qty where id = v_item.id;
  end loop;

  select coalesce(sum(ordered_quantity - received_quantity), 0), coalesce(sum(received_quantity), 0)
    into v_open, v_recv from purchase_order_items where purchase_order_id = p_po;

  update purchase_orders
     set status = case when v_open = 0 then 'RECEIVED' when v_recv > 0 then 'PARTIALLY_RECEIVED' else status end
   where id = p_po;
end $$;

-- ---------------------------------------------- read-side helper RPCs
create or replace function public.rpc_movements_daily(p_days int default 30)
returns table (day date, receipts bigint, issues bigint, returns bigint, adjustments bigint)
language sql stable security invoker set search_path = public as $$
  select d::date,
         coalesce(sum(abs(m.signed_quantity)) filter (where m.movement_type = 'RECEIPT'), 0)::bigint,
         coalesce(sum(abs(m.signed_quantity)) filter (where m.movement_type = 'ISSUE'), 0)::bigint,
         coalesce(sum(abs(m.signed_quantity)) filter (where m.movement_type = 'RETURN'), 0)::bigint,
         coalesce(sum(abs(m.signed_quantity)) filter (where m.movement_type = 'ADJUSTMENT'), 0)::bigint
    from generate_series(current_date - (greatest(p_days,1) - 1), current_date, interval '1 day') d
    left join stock_movements m on m.created_at::date = d::date
   group by d order by d
$$;

create or replace function public.rpc_movement_summary(
  p_from date default null, p_to date default null, p_product uuid default null,
  p_category uuid default null, p_location uuid default null, p_type text default null)
returns table (receipts bigint, issues bigint, returns bigint, adjustments bigint, net bigint, movement_count bigint)
language sql stable security invoker set search_path = public as $$
  select coalesce(sum(m.signed_quantity) filter (where m.movement_type = 'RECEIPT'), 0)::bigint,
         coalesce(sum(-m.signed_quantity) filter (where m.movement_type = 'ISSUE'), 0)::bigint,
         coalesce(sum(m.signed_quantity) filter (where m.movement_type = 'RETURN'), 0)::bigint,
         coalesce(sum(m.signed_quantity) filter (where m.movement_type = 'ADJUSTMENT'), 0)::bigint,
         coalesce(sum(m.signed_quantity), 0)::bigint,
         count(*)::bigint
    from stock_movements m join products p on p.id = m.product_id
   where (p_from is null or m.created_at >= p_from::timestamptz)
     and (p_to is null or m.created_at < (p_to + 1)::timestamptz)
     and (p_product is null or m.product_id = p_product)
     and (p_category is null or p.category_id = p_category)
     and (p_location is null or m.location_id = p_location)
     and (p_type is null or m.movement_type = p_type)
$$;

-- ------------------------------------------------------------ privileges
revoke all on function public.post_stock_movement(text,uuid,uuid,integer,text,text,text,text,numeric,uuid,uuid) from public, anon;
revoke all on function public.review_adjustment(uuid,text,text) from public, anon;
revoke all on function public.save_purchase_order(uuid,uuid,date,text,jsonb) from public, anon;
revoke all on function public.send_purchase_order(uuid) from public, anon;
revoke all on function public.cancel_purchase_order(uuid) from public, anon;
revoke all on function public.receive_purchase_order_items(uuid,uuid,jsonb,text,uuid) from public, anon;
revoke all on function public.rpc_movements_daily(int) from public, anon;
revoke all on function public.rpc_movement_summary(date,date,uuid,uuid,uuid,text) from public, anon;
revoke all on function public.app_role() from public, anon;
revoke all on function public.app_require(text[]) from public, anon;

grant execute on function public.post_stock_movement(text,uuid,uuid,integer,text,text,text,text,numeric,uuid,uuid) to authenticated;
grant execute on function public.review_adjustment(uuid,text,text) to authenticated;
grant execute on function public.save_purchase_order(uuid,uuid,date,text,jsonb) to authenticated;
grant execute on function public.send_purchase_order(uuid) to authenticated;
grant execute on function public.cancel_purchase_order(uuid) to authenticated;
grant execute on function public.receive_purchase_order_items(uuid,uuid,jsonb,text,uuid) to authenticated;
grant execute on function public.rpc_movements_daily(int) to authenticated;
grant execute on function public.rpc_movement_summary(date,date,uuid,uuid,uuid,text) to authenticated;
grant execute on function public.app_role() to authenticated;
grant execute on function public.app_require(text[]) to authenticated;
