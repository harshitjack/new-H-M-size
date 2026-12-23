create extension if not exists pgcrypto;

create table if not exists public.brands (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.size_charts (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references public.brands(id) on delete cascade,
  category text not null check (category in ('T-shirts', 'Tops')),
  gender text not null check (gender in ('men', 'women')),
  size text not null,
  chest_min numeric,
  chest_max numeric,
  waist_min numeric,
  waist_max numeric,
  source_link text,
  last_updated date not null default current_date,
  unique (brand_id, category, gender, size),
  check (chest_min is null or chest_max is null or chest_min <= chest_max),
  check (waist_min is null or waist_max is null or waist_min <= waist_max)
);

create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  email text unique,
  created_at timestamptz not null default now()
);

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users(id) on delete cascade,
  brand_id uuid references public.brands(id) on delete set null,
  category text not null check (category in ('T-shirts', 'Tops')),
  gender text not null check (gender in ('men', 'women')),
  suggested_size text,
  fit_result text not null check (fit_result in ('too tight', 'perfect', 'too loose')),
  created_at timestamptz not null default now()
);

alter table public.brands enable row level security;
alter table public.size_charts enable row level security;
alter table public.users enable row level security;
alter table public.feedback enable row level security;

create policy "Public can read brand names" on public.brands
  for select using (true);
create policy "Public can read size charts" on public.size_charts
  for select using (true);
