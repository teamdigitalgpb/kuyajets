-- Kuya Jet's inventory schema for Supabase.
-- Run this once in your Supabase project: SQL Editor > New query > paste > Run.

create table if not exists public.products (
  id            text primary key,                 -- e.g. MT-001, never reused
  name          text not null,
  brand         text not null default '',
  category      text not null check (category in ('moto-tires','car-tires','moto-parts','accessories','tire-care')),
  description   text not null default '',
  price         numeric(10,2) not null check (price >= 0),
  quantity      integer not null default 0 check (quantity >= 0),
  low_stock_at  integer check (low_stock_at >= 0),
  image_url     text,
  available     boolean not null default true,
  featured      boolean not null default false,
  updated_at    timestamptz not null default now()
);

-- Staff list: only these signed-in users may change inventory.
create table if not exists public.staff (
  user_id uuid primary key references auth.users(id) on delete cascade,
  name    text
);

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
drop trigger if exists products_touch on public.products;
create trigger products_touch before update on public.products
  for each row execute function public.touch_updated_at();

create or replace function public.is_staff() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.staff where user_id = auth.uid());
$$;

alter table public.products enable row level security;
alter table public.staff enable row level security;

-- Anyone can read the catalog.
drop policy if exists "catalog is public" on public.products;
create policy "catalog is public" on public.products for select using (true);

-- Only staff can add or change products.
drop policy if exists "staff insert" on public.products;
create policy "staff insert" on public.products for insert to authenticated with check (public.is_staff());
drop policy if exists "staff update" on public.products;
create policy "staff update" on public.products for update to authenticated using (public.is_staff()) with check (public.is_staff());
drop policy if exists "staff delete" on public.products;
create policy "staff delete" on public.products for delete to authenticated using (public.is_staff());

drop policy if exists "staff see themselves" on public.staff;
create policy "staff see themselves" on public.staff for select to authenticated using (user_id = auth.uid());

-- Product photos bucket (public read, staff write).
insert into storage.buckets (id, name, public) values ('product-images', 'product-images', true)
  on conflict (id) do nothing;
drop policy if exists "staff upload images" on storage.objects;
create policy "staff upload images" on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and public.is_staff());
drop policy if exists "staff replace images" on storage.objects;
create policy "staff replace images" on storage.objects for update to authenticated
  using (bucket_id = 'product-images' and public.is_staff());

-- After creating a staff login (Authentication > Users > Add user), make it staff:
--   insert into public.staff (user_id, name)
--   select id, 'Kuya Jet' from auth.users where email = 'owner@example.com';
