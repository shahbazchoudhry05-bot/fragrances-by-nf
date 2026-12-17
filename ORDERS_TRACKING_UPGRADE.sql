-- Fragrances by NF: order history, readable order numbers, payment proof and tracking.
-- Run once in Supabase SQL Editor.

alter table public.orders add column if not exists order_number text;
alter table public.orders add column if not exists payment_screenshot_url text default '';
alter table public.orders add column if not exists tracking_number text default '';
alter table public.orders add column if not exists status text default 'pending';

create sequence if not exists public.nf_order_number_seq start 1;
create or replace function public.nf_assign_order_number()
returns trigger language plpgsql as $$
begin
  if new.order_number is null or btrim(new.order_number) = '' then
    new.order_number := 'NF-' || to_char(coalesce(new.created_at, now()), 'YYYY') || '-' || lpad(nextval('public.nf_order_number_seq')::text, 6, '0');
  end if;
  return new;
end;
$$;
drop trigger if exists nf_assign_order_number_trigger on public.orders;
create trigger nf_assign_order_number_trigger before insert on public.orders
for each row execute function public.nf_assign_order_number();

-- Backfill existing orders with a systematic customer-facing number.
with missing as (
  select id, row_number() over (order by created_at nulls last, id) as rn
  from public.orders where order_number is null or btrim(order_number) = ''
)
update public.orders o
set order_number = 'NF-' || to_char(coalesce(o.created_at, now()), 'YYYY') || '-' || lpad(missing.rn::text, 6, '0')
from missing where o.id = missing.id;
create unique index if not exists orders_order_number_unique on public.orders(order_number);
select setval('public.nf_order_number_seq', greatest(
  (select count(*) from public.orders),
  coalesce((select max(nullif(regexp_replace(order_number, '^.*-', ''), '')::bigint) from public.orders where order_number ~ '-[0-9]+$'), 1)
), true);
create unique index if not exists orders_tracking_number_unique
  on public.orders (tracking_number) where tracking_number is not null and tracking_number <> '';

-- Payment proof links use Supabase public URLs. Restrict upload size/types in production.
update storage.buckets set public = true where id = 'nf-media';
drop policy if exists "Allow upload nf-media" on storage.objects;
create policy "Allow upload nf-media" on storage.objects for insert with check (bucket_id = 'nf-media');
drop policy if exists "Public read nf-media" on storage.objects;
create policy "Public read nf-media" on storage.objects for select using (bucket_id = 'nf-media');

-- SECURITY: do not add unrestricted public SELECT/UPDATE policies to orders.
-- Admin order access must be protected by authenticated admin policies/server-side functions.
-- Public tracking should return only a matched order's non-sensitive tracking fields via a secure RPC.
