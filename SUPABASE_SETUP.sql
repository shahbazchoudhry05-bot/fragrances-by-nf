-- Safe additive upgrade for Fragrances by NF – Signature
create extension if not exists pgcrypto;

-- 1. Products table (adds discount & deal fields safely if missing)
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text default 'Signature',
  price numeric(12,2) not null check (price >= 0),
  discount_percent int default 0 check (discount_percent in (0, 10, 20, 30, 50)),
  deal_type text default 'none', -- none | bogo | b2g1 | limited | bundle
  deal_label text default '',
  offer_starts_at timestamptz,
  offer_ends_at timestamptz,
  image_url text default '',
  description text default '',
  is_active boolean default true,
  created_at timestamptz default now()
);

alter table public.products add column if not exists discount_percent int default 0;
alter table public.products add column if not exists deal_type text default 'none';
alter table public.products add column if not exists deal_label text default '';
alter table public.products add column if not exists offer_starts_at timestamptz;
alter table public.products add column if not exists offer_ends_at timestamptz;
alter table public.products add column if not exists image_url text default '';
alter table public.products add column if not exists is_active boolean default true;

-- 2. Promotional Ads table
create table if not exists public.promotional_ads (
  id uuid primary key default gen_random_uuid(),
  heading text not null,
  description text default '',
  button_text text default 'Shop Now',
  image_url text not null,
  target_type text default 'product', -- product | deal | category
  target_value text default '',
  starts_at timestamptz,
  ends_at timestamptz,
  is_active boolean default true,
  sort_order int default 0,
  created_at timestamptz default now()
);

alter table public.promotional_ads add column if not exists starts_at timestamptz;
alter table public.promotional_ads add column if not exists ends_at timestamptz;

-- 3. Store & Editable Online Payment Settings
create table if not exists public.store_settings (
  id text primary key default 'default',
  brand_name text default 'Fragrances by NF – Signature',
  currency text default 'PKR',
  payment_methods jsonb not null default '[
    {"id":"jazzcash","label":"JazzCash","account_title":"","account_number":"","iban":"","instructions":"Send exact discounted total and enter transaction ID.","enabled":true},
    {"id":"easypaisa","label":"Easypaisa","account_title":"","account_number":"","iban":"","instructions":"Send exact discounted total and enter transaction ID.","enabled":true},
    {"id":"bank","label":"Bank Transfer","account_title":"","account_number":"","iban":"","instructions":"Transfer exact discounted total to bank account.","enabled":true},
    {"id":"cod","label":"Cash on Delivery","account_title":"","account_number":"","iban":"","instructions":"Pay the final discounted bill upon delivery.","enabled":true}
  ]'::jsonb,
  updated_at timestamptz default now()
);

insert into public.store_settings (id) values ('default') on conflict (id) do nothing;

-- 4. Orders table (stores discounted bill totals)
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null,
  customer_phone text not null,
  customer_address text not null,
  payment_method text not null,
  payment_reference text default '',
  items jsonb not null,
  subtotal_original numeric(12,2) not null,
  discount_amount numeric(12,2) not null,
  final_total numeric(12,2) not null,
  status text default 'pending',
  created_at timestamptz default now()
);

-- 5. Supabase Storage bucket for product & promo ad images
insert into storage.buckets (id, name, public)
values ('nf-media', 'nf-media', true)
on conflict (id) do nothing;

-- Storage policies (public read; authenticated or anon demo write—tighten with auth in production)
drop policy if exists "Public read nf-media" on storage.objects;
create policy "Public read nf-media" on storage.objects
  for select using (bucket_id = 'nf-media');

drop policy if exists "Allow upload nf-media" on storage.objects;
create policy "Allow upload nf-media" on storage.objects
  for insert with check (bucket_id = 'nf-media');

drop policy if exists "Allow update nf-media" on storage.objects;
create policy "Allow update nf-media" on storage.objects
  for update using (bucket_id = 'nf-media');