-- Run this ONE-TIME upgrade after SUPABASE_SETUP.sql has completed.
-- Storefront can read the single public settings row; only authenticated store admins can change it.
create table if not exists public.store_settings (
  id integer primary key check (id = 1),
  store_name text not null default 'Fragrances by NF',
  whatsapp_number text,
  free_delivery_threshold_pkr integer not null default 5000 check (free_delivery_threshold_pkr >= 0),
  updated_at timestamptz not null default now()
);

alter table public.store_settings enable row level security;
drop policy if exists "Public can read store settings" on public.store_settings;
create policy "Public can read store settings" on public.store_settings
  for select to anon, authenticated using (true);
drop policy if exists "Admins manage store settings" on public.store_settings;
create policy "Admins manage store settings" on public.store_settings
  for all to authenticated using (public.is_store_admin()) with check (public.is_store_admin());

insert into public.store_settings (id, store_name, whatsapp_number, free_delivery_threshold_pkr)
values (1, 'Fragrances by NF', null, 5000)
on conflict (id) do nothing;

grant select on public.store_settings to anon, authenticated;
grant insert, update, delete on public.store_settings to authenticated;
