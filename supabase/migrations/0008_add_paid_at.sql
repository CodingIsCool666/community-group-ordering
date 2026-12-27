alter table public.orders
  add column if not exists paid_at timestamptz;

update public.orders
set paid_at = coalesce(paid_at, created_at)
where status = 'PAID';
