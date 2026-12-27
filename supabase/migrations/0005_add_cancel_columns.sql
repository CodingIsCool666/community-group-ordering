alter table public.orders
  add column if not exists cancel_token uuid,
  add column if not exists cancel_requested_at timestamptz,
  add column if not exists cancelled_at timestamptz;

update public.orders
set cancel_token = gen_random_uuid()
where cancel_token is null;

create unique index if not exists orders_cancel_token_key
  on public.orders(cancel_token);
