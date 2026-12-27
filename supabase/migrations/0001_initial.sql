-- Enable extensions
create extension if not exists "pgcrypto";

-- Enumerations as check constraints (per prompt)

create table if not exists order_events (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  start_at timestamptz not null,
  end_at timestamptz not null,
  pickup_start timestamptz not null,
  pickup_end timestamptz not null,
  status text not null check (status in ('UPCOMING', 'OPEN', 'CLOSED')),
  created_at timestamptz not null default now()
);

create table if not exists menu_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists menu_items (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references menu_categories(id) on delete cascade,
  name text not null,
  description text,
  price_cents integer not null,
  sku text,
  image_url text,
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists item_options (
  id uuid primary key default gen_random_uuid(),
  item_id uuid references menu_items(id) on delete cascade,
  name text not null,
  type text not null check (type in ('SINGLE', 'MULTI')),
  required boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

alter table item_options
  add column if not exists sort_order integer not null default 0;

create table if not exists item_option_values (
  id uuid primary key default gen_random_uuid(),
  option_id uuid references item_options(id) on delete cascade,
  label text not null,
  price_delta_cents integer not null default 0,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  event_id uuid references order_events(id) on delete set null,
  customer_name text not null,
  customer_email text not null,
  customer_phone text,
  notes text,
  status text not null default 'PENDING' check (status in ('PENDING','PREPARING','READY','PICKED_UP','CANCELLED')),
  subtotal_cents integer not null default 0,
  tax_cents integer not null default 0,
  fee_cents integer not null default 0,
  total_cents integer not null default 0,
  pickup_eta timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references orders(id) on delete cascade,
  item_id uuid references menu_items(id) on delete set null,
  qty integer not null default 1,
  unit_price_cents integer not null,
  item_name_snapshot text not null,
  created_at timestamptz not null default now()
);

create table if not exists order_item_options (
  id uuid primary key default gen_random_uuid(),
  order_item_id uuid references order_items(id) on delete cascade,
  option_value_id uuid references item_option_values(id) on delete set null,
  price_delta_cents integer not null default 0,
  label_snapshot text not null,
  created_at timestamptz not null default now()
);

create table if not exists menu_imports (
  id uuid primary key default gen_random_uuid(),
  source text not null,
  summary jsonb,
  created_at timestamptz not null default now()
);

-- Indexes
create index if not exists menu_items_category_idx on menu_items(category_id);
create index if not exists item_options_item_idx on item_options(item_id);
create index if not exists item_option_values_option_idx on item_option_values(option_id);
create index if not exists orders_event_idx on orders(event_id);
create index if not exists orders_status_idx on orders(status);
create index if not exists order_items_order_idx on order_items(order_id);
create index if not exists order_item_options_item_idx on order_item_options(order_item_id);

-- Realtime publication
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'orders'
  ) then
    alter publication supabase_realtime add table orders;
  end if;

  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'order_items'
  ) then
    alter publication supabase_realtime add table order_items;
  end if;
end
$$;

-- Row Level Security
alter table menu_categories enable row level security;
alter table menu_items enable row level security;
alter table item_options enable row level security;
alter table item_option_values enable row level security;
alter table order_events enable row level security;
alter table orders enable row level security;
alter table order_items enable row level security;
alter table order_item_options enable row level security;
alter table menu_imports enable row level security;

-- Basic anon read policies for public data
drop policy if exists "Public menu categories" on menu_categories;
create policy "Public menu categories"
  on menu_categories
  for select
  using (true);

drop policy if exists "Public menu items" on menu_items;
create policy "Public menu items"
  on menu_items
  for select
  using (active = true);

drop policy if exists "Public item options" on item_options;
create policy "Public item options"
  on item_options
  for select
  using (true);

drop policy if exists "Public item option values" on item_option_values;
create policy "Public item option values"
  on item_option_values
  for select
  using (true);

drop policy if exists "Public order events" on order_events;
create policy "Public order events"
  on order_events
  for select
  using (true);

-- Write access reserved for service key / admin
drop policy if exists "Service write orders" on orders;
create policy "Service write orders"
  on orders
  for all
  using (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');

drop policy if exists "Service write order items" on order_items;
create policy "Service write order items"
  on order_items
  for all
  using (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');

drop policy if exists "Service write order item options" on order_item_options;
create policy "Service write order item options"
  on order_item_options
  for all
  using (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');

drop policy if exists "Service write menu categories" on menu_categories;
create policy "Service write menu categories"
  on menu_categories
  for all
  using (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');

drop policy if exists "Service write menu items" on menu_items;
create policy "Service write menu items"
  on menu_items
  for all
  using (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');

drop policy if exists "Service write item options" on item_options;
create policy "Service write item options"
  on item_options
  for all
  using (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');

drop policy if exists "Service write item option values" on item_option_values;
create policy "Service write item option values"
  on item_option_values
  for all
  using (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');

drop policy if exists "Service write order events" on order_events;
create policy "Service write order events"
  on order_events
  for all
  using (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');

drop policy if exists "Service write menu imports" on menu_imports;
create policy "Service write menu imports"
  on menu_imports
  for all
  using (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');
