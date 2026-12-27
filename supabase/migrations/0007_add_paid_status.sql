do $$
declare
  existing_constraint text;
begin
  select con.conname
    into existing_constraint
  from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    join pg_namespace nsp on nsp.oid = con.connamespace
  where rel.relname = 'orders'
    and nsp.nspname = 'public'
    and con.contype = 'c'
    and pg_get_constraintdef(con.oid) ilike '%status%';

  if existing_constraint is not null then
    execute format('alter table public.orders drop constraint %I', existing_constraint);
  end if;
end $$;

alter table public.orders
  add constraint orders_status_check
  check (status in ('PENDING','PREPARING','READY','PICKED_UP','PAID','CANCELLED'));
