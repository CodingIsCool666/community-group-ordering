drop function if exists public.admin_event_item_totals();
drop function if exists public.admin_all_item_totals();

create or replace function public.admin_event_item_totals()
returns table (
  event_id uuid,
  event_name text,
  item_name text,
  qty bigint,
  total_cents bigint
)
language sql
stable
as $$
  select
    e.id as event_id,
    e.name as event_name,
    oi.item_name_snapshot as item_name,
    sum(oi.qty)::bigint as qty,
    sum(oi.qty * oi.unit_price_cents)::bigint as total_cents
  from public.orders o
  join public.order_items oi on oi.order_id = o.id
  join public.order_events e on e.id = o.event_id
  where coalesce(upper(o.status), '') not in ('CANCELLED', 'VOID', 'REFUNDED')
    and o.cancelled_at is null
  group by e.id, e.name, oi.item_name_snapshot
  order by e.name, oi.item_name_snapshot;
$$;

create or replace function public.admin_all_item_totals()
returns table (
  item_name text,
  qty bigint,
  total_cents bigint
)
language sql
stable
as $$
  select
    oi.item_name_snapshot as item_name,
    sum(oi.qty)::bigint as qty,
    sum(oi.qty * oi.unit_price_cents)::bigint as total_cents
  from public.orders o
  join public.order_items oi on oi.order_id = o.id
  where coalesce(upper(o.status), '') not in ('CANCELLED', 'VOID', 'REFUNDED')
    and o.cancelled_at is null
  group by oi.item_name_snapshot
  order by oi.item_name_snapshot;
$$;
