-- Countdowns to a day of their own or to an appointment, a vacation or a birthday, whose name and
-- day they follow. Days of their own can also be counted up from, like an anniversary.
alter table public.appointments add unique (id, household_id);
alter table public.vacations add unique (id, household_id);
alter table public.contacts add unique (id, household_id);

create table public.countdowns (
  id uuid primary key default gen_random_uuid(),
  -- Name, date and time are only stored for a day of its own.
  title text not null default '',
  date date,
  -- Local time. Null for the whole day.
  time time,
  counts_up boolean not null default false,
  appointment_id uuid,
  vacation_id uuid,
  -- The birthday of a contact or a pet.
  contact_id uuid,
  pet_id uuid,
  -- Also shown on the start page.
  pinned boolean not null default false,
  created_at timestamptz not null default now(),
  household_id uuid not null default private.household_id()
    references public.households (id) on delete cascade,
  foreign key (appointment_id, household_id)
    references public.appointments (id, household_id) on delete cascade,
  foreign key (vacation_id, household_id)
    references public.vacations (id, household_id) on delete cascade,
  foreign key (contact_id, household_id)
    references public.contacts (id, household_id) on delete cascade,
  foreign key (pet_id, household_id)
    references public.pets (id, household_id) on delete cascade,
  constraint countdowns_one_target
    check (num_nonnulls(date, appointment_id, vacation_id, contact_id, pet_id) = 1),
  constraint countdowns_title check ((date is not null) = (trim(title) <> '')),
  constraint countdowns_own_date check (date is not null or (time is null and not counts_up))
);
create index countdowns_household_id_idx on public.countdowns (household_id);
create index countdowns_appointment_id_idx on public.countdowns (appointment_id);
create index countdowns_vacation_id_idx on public.countdowns (vacation_id);
create index countdowns_contact_id_idx on public.countdowns (contact_id);
create index countdowns_pet_id_idx on public.countdowns (pet_id);

revoke all on public.countdowns from anon, authenticated;
grant select, insert, update, delete on public.countdowns to authenticated;
alter table public.countdowns enable row level security;
create policy "Members have full access to their household" on public.countdowns
  for all to authenticated
  using (household_id = (select private.household_id()))
  with check (household_id = (select private.household_id()));
alter publication supabase_realtime add table public.countdowns;
