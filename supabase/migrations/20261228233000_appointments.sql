-- Appointments of the household.
create type public.appointment_category as enum (
  'general', 'doctor', 'vet', 'home', 'leisure', 'travel', 'inspection'
);

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  title text not null check (trim(title) <> ''),
  date date not null,
  -- Local time. Null for the whole day.
  time time,
  -- The next vet and inspection ones are also shown with the pet and the car.
  category public.appointment_category not null default 'general',
  note text not null default '',
  created_at timestamptz not null default now()
);

revoke all on public.appointments from anon, authenticated;
grant select, insert, update, delete on public.appointments to authenticated;

alter table public.appointments enable row level security;

create policy "Household members have full access" on public.appointments
  for all to authenticated
  using ((select private.is_household_member()))
  with check ((select private.is_household_member()));

alter publication supabase_realtime add table public.appointments;
