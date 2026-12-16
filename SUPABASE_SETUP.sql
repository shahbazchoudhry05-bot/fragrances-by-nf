-- FRAGRANCES BY NF — secure Supabase setup
-- Run once in Supabase Dashboard > SQL Editor.
-- Then create an Auth user and add its UUID to public.admin_users (instructions in README).

create extension if not exists pgcrypto;

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.is_store_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admin_users a where a.user_id = (select auth.uid()));
$$;

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  price_pkr integer not null check (price_pkr > 0),
  category text not null check (category in ('For Him','For Her','Unisex')),
  description text not null default '',
  image_url text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  customer_name text not null,
  phone text not null,
  delivery_address text not null,
  payment_method text not null default 'Cash on Delivery',
  total_pkr integer not null check (total_pkr >= 0),
  status text not null default 'Pending' check (status in ('Pending','Confirmed','Processing','Shipped','Delivered','Cancelled')),
  created_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  unit_price_pkr integer not null check (unit_price_pkr > 0),
  quantity integer not null check (quantity > 0)
);

alter table public.admin_users enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

drop policy if exists "Admin can read own admin row" on public.admin_users;
create policy "Admin can read own admin row" on public.admin_users for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "Public reads active products" on public.products;
create policy "Public reads active products" on public.products for select to anon, authenticated using (active = true or public.is_store_admin());
drop policy if exists "Admins manage products" on public.products;
create policy "Admins manage products" on public.products for all to authenticated using (public.is_store_admin()) with check (public.is_store_admin());

drop policy if exists "Admins read orders" on public.orders;
create policy "Admins read orders" on public.orders for select to authenticated using (public.is_store_admin());
drop policy if exists "Admins update orders" on public.orders;
create policy "Admins update orders" on public.orders for update to authenticated using (public.is_store_admin()) with check (public.is_store_admin());
drop policy if exists "Admins delete orders" on public.orders;
create policy "Admins delete orders" on public.orders for delete to authenticated using (public.is_store_admin());

drop policy if exists "Admins read order items" on public.order_items;
create policy "Admins read order items" on public.order_items for select to authenticated using (public.is_store_admin());
drop policy if exists "Admins manage order items" on public.order_items;
create policy "Admins manage order items" on public.order_items for all to authenticated using (public.is_store_admin()) with check (public.is_store_admin());

-- Atomic public checkout. Prices and totals are calculated from database records, not browser input.
create or replace function public.place_store_order(order_data jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_order_id uuid;
  v_order_number text;
  v_total integer := 0;
  v_item jsonb;
  v_product public.products%rowtype;
  v_qty integer;
  v_customer text;
  v_phone text;
  v_address text;
begin
  v_customer := nullif(trim(order_data->>'customer_name'), '');
  v_phone := nullif(trim(order_data->>'phone'), '');
  v_address := nullif(trim(order_data->>'delivery_address'), '');
  if v_customer is null or v_phone is null or v_address is null then
    raise exception 'Please provide your name, phone and delivery address';
  end if;
  if jsonb_typeof(order_data->'items') <> 'array' or jsonb_array_length(order_data->'items') < 1 or jsonb_array_length(order_data->'items') > 30 then
    raise exception 'Invalid order items';
  end if;
  for v_item in select * from jsonb_array_elements(order_data->'items') loop
    v_qty := (v_item->>'quantity')::integer;
    if v_qty < 1 or v_qty > 20 then raise exception 'Invalid item quantity'; end if;
    select * into v_product from public.products where id = (v_item->>'product_id')::uuid and active = true;
    if not found then raise exception 'A selected product is unavailable'; end if;
    v_total := v_total + (v_product.price_pkr * v_qty);
  end loop;
  v_order_number := 'NF' || to_char(now() at time zone 'utc','YYMMDD') || upper(substr(encode(gen_random_bytes(5),'hex'),1,8));
  insert into public.orders(order_number,customer_name,phone,delivery_address,payment_method,total_pkr,status)
  values(v_order_number,v_customer,v_phone,v_address,'Cash on Delivery',v_total,'Pending') returning id into v_order_id;
  for v_item in select * from jsonb_array_elements(order_data->'items') loop
    v_qty := (v_item->>'quantity')::integer;
    select * into v_product from public.products where id = (v_item->>'product_id')::uuid and active = true;
    insert into public.order_items(order_id,product_id,product_name,unit_price_pkr,quantity)
    values(v_order_id,v_product.id,v_product.name,v_product.price_pkr,v_qty);
  end loop;
  return jsonb_build_object('order_number',v_order_number);
end;
$$;
revoke all on function public.place_store_order(jsonb) from public;
grant execute on function public.place_store_order(jsonb) to anon, authenticated;

-- Starter products (only insert when table is empty)
insert into public.products(name,price_pkr,category,description)
select v.name,v.price,v.category,v.description
from (values
 ('Oud Royale',4200,'For Him','Deep oud, warm amber and a confident finish.'),
 ('Velvet Bloom',3800,'For Her','A soft floral signature with a modern edge.'),
 ('Noir Essence',4500,'Unisex','Smoky woods and refined spice for every occasion.'),
 ('Amber Dusk',3500,'For Him','Warm amber notes with an effortless character.'),
 ('Rose Élixir',3900,'For Her','Elegant rose wrapped in a smooth musky base.'),
 ('Musk Atelier',3200,'Unisex','Clean, intimate musk made for everyday wear.')
) as v(name,price,category,description)
where not exists (select 1 from public.products);

-- No secret/service-role key is needed in the website.
