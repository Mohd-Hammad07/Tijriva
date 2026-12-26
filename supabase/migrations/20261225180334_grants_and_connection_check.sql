-- TIJRIVA Table Grants, RLS Query Optimization & Connection Check (Step 8)

grant usage on schema public to anon, authenticated;

grant select, insert, delete on public.normalized_sales to authenticated;
grant select, insert, update, delete on public.datasets, public.dataset_rows, public.advisor_messages to authenticated;

-- Optimize per-user RLS policies with (select auth.uid()) and explicit role scope
drop policy if exists "Owners read own sales" on public.normalized_sales;
create policy "Owners read own sales" on public.normalized_sales
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Owners insert own sales" on public.normalized_sales;
create policy "Owners insert own sales" on public.normalized_sales
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Owners delete own sales" on public.normalized_sales;
create policy "Owners delete own sales" on public.normalized_sales
  for delete to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Owners manage own datasets" on public.datasets;
create policy "Owners manage own datasets" on public.datasets
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Owners manage own dataset rows" on public.dataset_rows;
create policy "Owners manage own dataset rows" on public.dataset_rows
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Owners manage own advisor messages" on public.advisor_messages;
create policy "Owners manage own advisor messages" on public.advisor_messages
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Allow submitting integration waitlist requests without exposing SELECT access
grant insert on public.integration_requests to anon, authenticated;
drop policy if exists "Anyone can submit integration requests" on public.integration_requests;
create policy "Anyone can submit integration requests" on public.integration_requests
  for insert to anon, authenticated
  with check (
    length(trim(system_name)) > 0
    and position('@' in contact_email) > 1
  );

-- Step 8 connection verification table (keep or drop after verification)
create table if not exists public.todos (
  id bigserial primary key,
  title text not null,
  created_at timestamptz not null default now()
);

alter table public.todos enable row level security;

grant select on public.todos to anon, authenticated;

drop policy if exists "Anyone can read todos" on public.todos;
create policy "Anyone can read todos" on public.todos
  for select to anon, authenticated
  using (true);

insert into public.todos (title)
select 'Tijriva Supabase connection verified'
where not exists (select 1 from public.todos);
