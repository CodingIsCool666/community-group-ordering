alter table orders add column if not exists pickup_code text;
drop index if exists orders_pickup_code_key;
create unique index if not exists orders_event_pickup_code_key
  on orders(event_id, pickup_code)
  where pickup_code is not null;

