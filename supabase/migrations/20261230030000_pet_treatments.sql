-- What a pet needs again and again, like worming and vaccinations: when it was last done and is due next.
create table public.pet_treatments (
  id uuid primary key default gen_random_uuid(),
  pet_id uuid not null,
  name text not null check (trim(name) <> ''),
  -- Null while unknown.
  last_date date,
  due_date date,
  created_at timestamptz not null default now(),
  household_id uuid not null default private.household_id()
    references public.households (id) on delete cascade,
  foreign key (pet_id, household_id)
    references public.pets (id, household_id) on delete cascade
);
create index pet_treatments_pet_id_idx on public.pet_treatments (pet_id);
create index pet_treatments_household_id_idx on public.pet_treatments (household_id);

revoke all on public.pet_treatments from anon, authenticated;
grant select, insert, update, delete on public.pet_treatments to authenticated;
alter table public.pet_treatments enable row level security;
create policy "Members have full access to their household" on public.pet_treatments
  for all to authenticated
  using (household_id = (select private.household_id()))
  with check (household_id = (select private.household_id()));
alter publication supabase_realtime add table public.pet_treatments;
