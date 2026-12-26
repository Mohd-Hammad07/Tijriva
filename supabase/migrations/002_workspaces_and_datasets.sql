-- TIJRIVA Private Client Workspaces, Imported Workbooks & Persisted Advisor Threads
-- Strictly enforces per-client isolation via Postgres Row Level Security (auth.uid() = user_id)

create table if not exists public.datasets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  source_name text not null,
  file_name text not null,
  sheet_name text not null default 'Sheet1',
  content_fingerprint text not null,
  cost_basis text not null default 'total' check (cost_basis in ('total', 'unit')),
  has_opex boolean not null default false,
  accepted_rows integer not null default 0,
  skipped_rows integer not null default 0,
  unknown_cost_rows integer not null default 0,
  zero_cost_rows integer not null default 0,
  audit_summary jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint datasets_user_fingerprint_unique unique (user_id, content_fingerprint)
);

create table if not exists public.dataset_rows (
  id uuid primary key default gen_random_uuid(),
  dataset_id uuid not null references public.datasets(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  source_row_number integer not null,
  sale_date date not null,
  product text not null,
  category text not null default 'General',
  quantity numeric(12,3) not null default 1,
  revenue numeric(12,2) not null,
  cost numeric(12,2),
  cost_known boolean not null default true,
  opex numeric(12,2),
  created_at timestamptz not null default now()
);

create table if not exists public.advisor_messages (
  id uuid primary key default gen_random_uuid(),
  dataset_id uuid not null references public.datasets(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user', 'advisor')),
  lang text not null check (lang in ('en', 'ar')),
  content text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_datasets_user_created
  on public.datasets (user_id, created_at desc);

create index if not exists idx_dataset_rows_dataset_user
  on public.dataset_rows (dataset_id, user_id, source_row_number);

create index if not exists idx_advisor_messages_dataset_user
  on public.advisor_messages (dataset_id, user_id, created_at asc);

alter table public.datasets enable row level security;
alter table public.dataset_rows enable row level security;
alter table public.advisor_messages enable row level security;

-- Strict Row Level Security policies scoped to authenticated user_id
drop policy if exists "Owners manage own datasets" on public.datasets;
create policy "Owners manage own datasets" on public.datasets
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Owners manage own dataset rows" on public.dataset_rows;
create policy "Owners manage own dataset rows" on public.dataset_rows
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Owners manage own advisor messages" on public.advisor_messages;
create policy "Owners manage own advisor messages" on public.advisor_messages
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
