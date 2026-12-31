-- The home of the household: address and monthly costs over time.
create table public.homes (
  id uuid primary key default gen_random_uuid(),
  address text not null default ''
);
insert into public.homes default values;

create type public.home_cost_category as enum (
  'cold_rent', 'warm_rent', 'electricity', 'heating', 'water', 'internet'
);

-- Every update of a cost is a new row, which makes up its history.
create table public.home_costs (
  id uuid primary key default gen_random_uuid(),
  home_id uuid not null references public.homes (id) on delete cascade,
  category public.home_cost_category not null,
  -- The day from which the amount applies.
  date date not null,
  -- Euros per month.
  amount numeric(8, 2) not null check (amount >= 0),
  created_at timestamptz not null default now()
);
create index home_costs_home_id_idx on public.home_costs (home_id);

revoke all on public.homes, public.home_costs from anon, authenticated;
-- The app has a page for the one home and does not add or remove any.
grant select, update (address) on public.homes to authenticated;
grant select, insert, delete on public.home_costs to authenticated;

alter table public.homes enable row level security;
alter table public.home_costs enable row level security;

create policy "Household members have full access" on public.homes
  for all to authenticated
  using ((select private.is_household_member()))
  with check ((select private.is_household_member()));

create policy "Household members have full access" on public.home_costs
  for all to authenticated
  using ((select private.is_household_member()))
  with check ((select private.is_household_member()));

alter publication supabase_realtime add table public.homes, public.home_costs;
