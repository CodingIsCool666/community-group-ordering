alter table public.orders
  add column if not exists updated_at timestamptz;

create or replace function public.replace_order_contents(
  p_order_id uuid,
  p_cancel_token uuid,
  p_customer_name text,
  p_customer_email text,
  p_customer_phone text,
  p_notes text,
  p_share_with_group boolean,
  p_subtotal_cents integer,
  p_fee_cents integer,
  p_total_cents integer,
  p_items jsonb,
  p_options jsonb
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'ORDER_ITEMS_REQUIRED';
  end if;

  perform 1
  from public.orders
  where id = p_order_id
    and cancel_token = p_cancel_token
    and status in ('PENDING', 'PREPARING')
    and cancelled_at is null
  for update;

  if not found then
    raise exception 'ORDER_STATUS_CONFLICT';
  end if;

  update public.orders
  set customer_name = p_customer_name,
      customer_email = p_customer_email,
      customer_phone = p_customer_phone,
      notes = p_notes,
      share_with_group = p_share_with_group,
      subtotal_cents = p_subtotal_cents,
      fee_cents = p_fee_cents,
      total_cents = p_total_cents,
      updated_at = now()
  where id = p_order_id;

  delete from public.order_items where order_id = p_order_id;

  insert into public.order_items (
    id,
    order_id,
    item_id,
    qty,
    unit_price_cents,
    item_name_snapshot
  )
  select
    (entry->>'id')::uuid,
    p_order_id,
    (entry->>'item_id')::uuid,
    (entry->>'qty')::integer,
    (entry->>'unit_price_cents')::integer,
    entry->>'item_name_snapshot'
  from jsonb_array_elements(p_items) as entry;

  insert into public.order_item_options (
    id,
    order_item_id,
    option_value_id,
    price_delta_cents,
    label_snapshot
  )
  select
    (entry->>'id')::uuid,
    (entry->>'order_item_id')::uuid,
    nullif(entry->>'option_value_id', '')::uuid,
    (entry->>'price_delta_cents')::integer,
    entry->>'label_snapshot'
  from jsonb_array_elements(coalesce(p_options, '[]'::jsonb)) as entry;
end;
$$;

revoke execute on function public.replace_order_contents(
  uuid, uuid, text, text, text, text, boolean, integer, integer, integer, jsonb, jsonb
) from public, anon, authenticated;

grant execute on function public.replace_order_contents(
  uuid, uuid, text, text, text, text, boolean, integer, integer, integer, jsonb, jsonb
) to service_role;
