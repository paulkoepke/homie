-- The pet of the household: birthday and weight over time.
create table public.pets (
  id uuid primary key default gen_random_uuid(),
  name text not null check (trim(name) <> ''),
  -- Null while unknown.
  birthday date
);
insert into public.pets (name) values ('Bello');

create table public.pet_weights (
  id uuid primary key default gen_random_uuid(),
  pet_id uuid not null references public.pets (id) on delete cascade,
  date date not null,
  kilograms numeric not null check (kilograms > 0),
  created_at timestamptz not null default now()
);
create index pet_weights_pet_id_idx on public.pet_weights (pet_id);

revoke all on public.pets, public.pet_weights from anon, authenticated;
-- The app has a page for the one pet and does not add or remove any.
grant select, update (birthday) on public.pets to authenticated;
grant select, insert, delete on public.pet_weights to authenticated;

alter table public.pets enable row level security;
alter table public.pet_weights enable row level security;

create policy "Household members have full access" on public.pets
  for all to authenticated
  using ((select private.is_household_member()))
  with check ((select private.is_household_member()));

create policy "Household members have full access" on public.pet_weights
  for all to authenticated
  using ((select private.is_household_member()))
  with check ((select private.is_household_member()));

alter publication supabase_realtime add table public.pets, public.pet_weights;
