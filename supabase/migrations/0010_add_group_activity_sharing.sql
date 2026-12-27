alter table public.orders
  add column if not exists share_with_group boolean not null default false;

create index if not exists orders_shared_group_activity_idx
  on public.orders (event_id, created_at desc)
  where share_with_group is true
    and cancelled_at is null
    and status not in ('CANCELLED', 'VOID', 'REFUNDED');
