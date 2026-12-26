-- TIJRIVA Normalized Retail & Café Intelligence Schema
-- Compliant with Saudi PDPL (user-scoped Row Level Security)

create table if not exists public.normalized_sales (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  source_name text not null,
  sale_date date not null,
  product text not null,
  category text default 'General',
  quantity numeric not null default 1,
  revenue numeric(12,2) not null,
  cost numeric(12,2) not null,
  created_at timestamptz not null default now()
);

create table if not exists public.integration_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  system_name text not null,
  contact_email text not null,
  created_at timestamptz not null default now()
);

alter table public.normalized_sales enable row level security;
alter table public.integration_requests enable row level security;

create policy "Owners read own sales" on public.normalized_sales
  for select using (auth.uid() = user_id);
create policy "Owners insert own sales" on public.normalized_sales
  for insert with check (auth.uid() = user_id);
create policy "Owners delete own sales" on public.normalized_sales
  for delete using (auth.uid() = user_id);
