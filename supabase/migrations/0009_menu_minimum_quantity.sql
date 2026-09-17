-- NULL means no special minimum: existing dishes can still be ordered singly.
alter table public.menu_items
  add column if not exists min_quantity integer
    check (min_quantity is null or min_quantity >= 1);

comment on column public.menu_items.min_quantity is
  'Optional minimum quantity per cart selection. NULL defaults to one.';
