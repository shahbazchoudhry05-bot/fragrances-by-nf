-- Run this in Supabase SQL Editor after the existing setup.
alter table public.orders add column if not exists payment_screenshot_url text default '';
alter table public.orders add column if not exists tracking_number text default '';
alter table public.orders add column if not exists status text default 'pending';
create unique index if not exists orders_tracking_number_unique
  on public.orders (tracking_number) where tracking_number is not null and tracking_number <> '';

-- Ensure storage accepts payment proof uploads to the existing public nf-media bucket.
drop policy if exists "Allow upload nf-media" on storage.objects;
create policy "Allow upload nf-media" on storage.objects
  for insert with check (bucket_id = 'nf-media');
drop policy if exists "Public read nf-media" on storage.objects;
create policy "Public read nf-media" on storage.objects
  for select using (bucket_id = 'nf-media');

-- NOTE: the current storefront uses anon-key access for order insert/read/update.
-- For a public production store, restrict order reads/updates to authenticated admins
-- and expose customer tracking through a secure server-side endpoint/RPC.
