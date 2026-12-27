-- A menu item's cap is applied separately to each ordering event.
-- Existing items remain unlimited until staff configure a cap.
alter table public.menu_items
  add column if not exists event_quantity_limit integer
    check (event_quantity_limit is null or event_quantity_limit >= 0);

create index if not exists order_items_item_order_idx
  on public.order_items (item_id, order_id);

-- Only the service role can read availability. The application exposes the
-- allowance needed for quantity controls, never customer/order totals.
create or replace function public.event_item_availability(p_event_id uuid)
returns table (item_id uuid, available_quantity integer)
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
begin
  if not exists (
    select 1 from public.order_events e
    where e.id = p_event_id and e.status = 'OPEN'
      and e.start_at <= clock_timestamp() and e.end_at > clock_timestamp()
  ) then
    raise exception using message = 'EVENT_UNAVAILABLE';
  end if;

  return query
  select mi.id,
    case when mi.event_quantity_limit is null then null
      else greatest(0::bigint, mi.event_quantity_limit::bigint - coalesce(used.qty, 0))::integer
    end
  from public.menu_items mi
  left join (
    select oi.item_id, sum(oi.qty)::bigint as qty
    from public.order_items oi
    join public.orders o on o.id = oi.order_id
    where o.event_id = p_event_id and o.cancelled_at is null
      and upper(o.status) not in ('CANCELLED', 'VOID', 'REFUNDED')
    group by oi.item_id
  ) used on used.item_id = mi.id
  where mi.active;
end;
$$;

-- The event row serializes both checkout and reactivation for this event.
-- All order records are inserted in one transaction, so a failed modifier or
-- stock check cannot leave a partial order or consume any capacity.
create or replace function public.create_order_with_inventory(
  p_order jsonb,
  p_items jsonb,
  p_options jsonb,
  p_allow_duplicate_order boolean default false
)
returns jsonb
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_event public.order_events%rowtype;
  v_order_id uuid;
  v_event_id uuid;
  v_line record;
  v_used bigint;
  v_pickup_number numeric;
  v_pickup_code text;
  v_subtotal bigint;
begin
  if jsonb_typeof(p_order) is distinct from 'object'
    or jsonb_typeof(p_items) is distinct from 'array'
    or jsonb_typeof(p_options) is distinct from 'array' then
    raise exception using message = 'INVALID_ORDER';
  end if;
  if jsonb_array_length(p_items) = 0 then
    raise exception using message = 'INVALID_ORDER';
  end if;

  v_order_id := (p_order->>'id')::uuid;
  v_event_id := (p_order->>'event_id')::uuid;
  if v_order_id is null or v_event_id is null
    or nullif(btrim(p_order->>'customer_name'), '') is null
    or (p_order->>'cancel_token')::uuid is null then
    raise exception using message = 'INVALID_ORDER';
  end if;

  select * into v_event from public.order_events
    where id = v_event_id for update;
  if not found or v_event.status <> 'OPEN'
    or v_event.start_at > clock_timestamp() or v_event.end_at <= clock_timestamp() then
    raise exception using message = 'EVENT_UNAVAILABLE';
  end if;

  if not coalesce(p_allow_duplicate_order, false) and exists (
    select 1 from public.orders o
    where o.event_id = v_event_id
      and o.customer_phone = p_order->>'customer_phone'
      and lower(btrim(o.customer_name)) = lower(btrim(p_order->>'customer_name'))
      and o.status <> 'CANCELLED'
  ) then
    raise exception using message = 'DUPLICATE_ORDER';
  end if;

  if exists (
    select 1 from jsonb_to_recordset(p_items)
      as line(id uuid, item_id uuid, qty integer, unit_price_cents integer, item_name_snapshot text)
    where line.id is null or line.item_id is null or line.qty is null or line.qty <= 0
      or line.unit_price_cents is null or line.unit_price_cents < 0
      or line.item_name_snapshot is null
  ) then
    raise exception using message = 'INVALID_ORDER_ITEMS';
  end if;

  -- Take shared locks in a consistent order. These allow other events to order
  -- the same dish while preventing a cap/visibility edit during this checkout.
  perform mi.id from public.menu_items mi
    where mi.id in (select (line->>'item_id')::uuid from jsonb_array_elements(p_items) line)
    order by mi.id for share;

  for v_line in
    select requested.item_id, requested.qty, mi.id as existing_id,
      mi.active, mi.event_quantity_limit
    from (
      select line.item_id, sum(line.qty)::bigint as qty
      from jsonb_to_recordset(p_items) as line(item_id uuid, qty integer)
      group by line.item_id
    ) requested
    left join public.menu_items mi on mi.id = requested.item_id
    order by requested.item_id
  loop
    if v_line.existing_id is null or not v_line.active then
      raise exception using message = 'ITEM_QUANTITY_UNAVAILABLE', detail = v_line.item_id::text;
    end if;
    if v_line.event_quantity_limit is not null then
      select coalesce(sum(oi.qty), 0)::bigint into v_used
      from public.order_items oi join public.orders o on o.id = oi.order_id
      where o.event_id = v_event_id and oi.item_id = v_line.item_id
        and o.cancelled_at is null and upper(o.status) not in ('CANCELLED', 'VOID', 'REFUNDED');
      if v_line.qty > greatest(0::bigint, v_line.event_quantity_limit::bigint - v_used) then
        raise exception using message = 'ITEM_QUANTITY_UNAVAILABLE', detail = v_line.item_id::text;
      end if;
    end if;
  end loop;

  select sum(line.qty::bigint * line.unit_price_cents::bigint)
    into v_subtotal
    from jsonb_to_recordset(p_items) as line(qty integer, unit_price_cents integer);
  if v_subtotal is distinct from (p_order->>'subtotal_cents')::bigint
    or (p_order->>'fee_cents')::integer is null or (p_order->>'fee_cents')::integer < 0
    or v_subtotal + (p_order->>'fee_cents')::integer
      is distinct from (p_order->>'total_cents')::bigint then
    raise exception using message = 'INVALID_ORDER_TOTAL';
  end if;

  -- A modifier may only reference a line in this order.
  if exists (
    select 1 from jsonb_to_recordset(p_options)
      as option(id uuid, order_item_id uuid, price_delta_cents integer, label_snapshot text)
    where option.id is null or option.order_item_id is null
      or option.price_delta_cents is null or option.label_snapshot is null
      or not exists (
        select 1 from jsonb_array_elements(p_items) line
        where (line->>'id')::uuid = option.order_item_id
      )
  ) then
    raise exception using message = 'INVALID_ORDER_OPTIONS';
  end if;

  select coalesce(max(o.pickup_code::numeric), 0) + 1 into v_pickup_number
    from public.orders o
    where o.event_id = v_event_id and o.pickup_code ~ '^[0-9]+$';
  v_pickup_code := lpad(v_pickup_number::text, greatest(3, length(v_pickup_number::text)), '0');

  insert into public.orders (
    id, event_id, customer_name, customer_email, customer_phone, notes,
    status, subtotal_cents, fee_cents, total_cents, pickup_code, cancel_token
  ) values (
    v_order_id, v_event_id, btrim(p_order->>'customer_name'),
    coalesce(p_order->>'customer_email', ''), p_order->>'customer_phone', p_order->>'notes',
    'PENDING', (p_order->>'subtotal_cents')::integer, (p_order->>'fee_cents')::integer,
    (p_order->>'total_cents')::integer, v_pickup_code, (p_order->>'cancel_token')::uuid
  );

  insert into public.order_items (id, order_id, item_id, qty, unit_price_cents, item_name_snapshot)
    select line.id, v_order_id, line.item_id, line.qty, line.unit_price_cents, line.item_name_snapshot
    from jsonb_to_recordset(p_items)
      as line(id uuid, item_id uuid, qty integer, unit_price_cents integer, item_name_snapshot text);

  insert into public.order_item_options (id, order_item_id, option_value_id, price_delta_cents, label_snapshot)
    select option.id, option.order_item_id, option.option_value_id, option.price_delta_cents, option.label_snapshot
    from jsonb_to_recordset(p_options)
      as option(id uuid, order_item_id uuid, option_value_id uuid, price_delta_cents integer, label_snapshot text);

  return jsonb_build_object('order_id', v_order_id, 'pickup_code', v_pickup_code);
end;
$$;

-- Cancelling releases capacity through the status predicate above. Reopening
-- reserves it again and must share checkout's event lock and capacity check.
create or replace function public.update_order_with_inventory(
  p_order_id uuid,
  p_status text default null,
  p_paid boolean default null
)
returns jsonb
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_order public.orders%rowtype;
  v_event_id uuid;
  v_target_status text;
  v_line record;
  v_used bigint;
begin
  if p_status is not null and p_status not in ('PENDING', 'PREPARING', 'READY', 'PICKED_UP', 'PAID', 'CANCELLED') then
    raise exception using message = 'INVALID_ORDER_STATUS';
  end if;

  select event_id into v_event_id from public.orders where id = p_order_id;
  if not found then
    raise exception using message = 'ORDER_NOT_FOUND';
  end if;
  if v_event_id is not null then
    perform id from public.order_events where id = v_event_id for update;
  end if;
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception using message = 'ORDER_NOT_FOUND';
  end if;
  if v_order.event_id is distinct from v_event_id then
    raise exception using message = 'ORDER_STATUS_CONFLICT';
  end if;
  v_target_status := coalesce(p_status, v_order.status);

  if p_status is not null and v_target_status not in ('CANCELLED', 'VOID', 'REFUNDED')
    and (upper(v_order.status) in ('CANCELLED', 'VOID', 'REFUNDED') or v_order.cancelled_at is not null) then
    if v_event_id is null then
      raise exception using message = 'EVENT_UNAVAILABLE';
    end if;

    perform mi.id from public.menu_items mi
      where mi.id in (select oi.item_id from public.order_items oi where oi.order_id = p_order_id)
      order by mi.id for share;

    for v_line in
      select oi.item_id, sum(oi.qty)::bigint as qty, mi.event_quantity_limit
      from public.order_items oi
      join public.menu_items mi on mi.id = oi.item_id
      where oi.order_id = p_order_id
      group by oi.item_id, mi.event_quantity_limit
      order by oi.item_id
    loop
      if v_line.event_quantity_limit is not null then
        select coalesce(sum(oi.qty), 0)::bigint into v_used
        from public.order_items oi join public.orders o on o.id = oi.order_id
        where o.event_id = v_event_id and oi.item_id = v_line.item_id and o.id <> p_order_id
          and o.cancelled_at is null and upper(o.status) not in ('CANCELLED', 'VOID', 'REFUNDED');
        if v_line.qty > greatest(0::bigint, v_line.event_quantity_limit::bigint - v_used) then
          raise exception using message = 'ITEM_QUANTITY_UNAVAILABLE', detail = v_line.item_id::text;
        end if;
      end if;
    end loop;
  end if;

  update public.orders set
    status = v_target_status,
    paid_at = case when p_paid is null then paid_at when p_paid then clock_timestamp() else null end,
    cancel_requested_at = case
      when p_status = 'CANCELLED' then coalesce(cancel_requested_at, clock_timestamp())
      when p_status is not null then null else cancel_requested_at end,
    cancelled_at = case
      when p_status = 'CANCELLED' then coalesce(cancelled_at, clock_timestamp())
      when p_status is not null then null else cancelled_at end
  where id = p_order_id;

  return jsonb_build_object('event_id', v_event_id);
end;
$$;

revoke all on function public.event_item_availability(uuid) from public, anon, authenticated;
revoke all on function public.create_order_with_inventory(jsonb, jsonb, jsonb, boolean) from public, anon, authenticated;
revoke all on function public.update_order_with_inventory(uuid, text, boolean) from public, anon, authenticated;
grant execute on function public.event_item_availability(uuid) to service_role;
grant execute on function public.create_order_with_inventory(jsonb, jsonb, jsonb, boolean) to service_role;
grant execute on function public.update_order_with_inventory(uuid, text, boolean) to service_role;
