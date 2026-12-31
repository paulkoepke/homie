-- Vacation days: who takes them, how many there are per year and when they are taken.

-- The state decides which public holidays there are. Null while unknown.
create type public.german_state as enum (
  'BW', 'BY', 'BE', 'BB', 'HB', 'HH', 'HE', 'MV', 'NI', 'NW', 'RP', 'SL', 'SN', 'ST', 'SH', 'TH'
);
alter table public.homes add column state public.german_state;
grant update (state) on public.homes to authenticated;

create type public.person_color as enum (
  'blue', 'orange', 'green', 'pink', 'purple', 'teal', 'yellow', 'red'
);

-- Not only for vacations. Not tied to accounts, so that people without one can be added as well.
create table public.people (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default private.household_id()
    references public.households (id) on delete cascade,
  name text not null check (trim(name) <> ''),
  color public.person_color not null,
  created_at timestamptz not null default now(),
  unique (id, household_id)
);
create index people_household_id_idx on public.people (household_id);

create table public.vacation_allowances (
  person_id uuid not null,
  year int not null check (year between 2000 and 2100),
  days numeric not null check (days between 0 and 366),
  -- What was left of the year before.
  carried_over numeric not null default 0 check (carried_over between 0 and 366),
  household_id uuid not null default private.household_id()
    references public.households (id) on delete cascade,
  primary key (person_id, year),
  foreign key (person_id, household_id)
    references public.people (id, household_id) on delete cascade
);
create index vacation_allowances_household_id_idx on public.vacation_allowances (household_id);

create table public.vacations (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null,
  title text not null default '',
  start_date date not null,
  -- The last day off, the same as the first one for a single day.
  end_date date not null,
  half_start boolean not null default false,
  half_end boolean not null default false,
  created_at timestamptz not null default now(),
  household_id uuid not null default private.household_id()
    references public.households (id) on delete cascade,
  foreign key (person_id, household_id)
    references public.people (id, household_id) on delete cascade,
  constraint vacations_length check (end_date between start_date and start_date + 366),
  -- A single half day only uses the first one.
  constraint vacations_half_end check (not half_end or end_date > start_date)
);
create index vacations_person_id_idx on public.vacations (person_id);
create index vacations_household_id_idx on public.vacations (household_id);

do $$
declare
  v_table text;
begin
  foreach v_table in array array['people', 'vacation_allowances', 'vacations'] loop
    execute format('revoke all on public.%I from anon, authenticated', v_table);
    execute format('grant select, insert, update, delete on public.%I to authenticated', v_table);
    execute format('alter table public.%I enable row level security', v_table);
    execute format(
      'create policy "Members have full access to their household" on public.%I
        for all to authenticated
        using (household_id = (select private.household_id()))
        with check (household_id = (select private.household_id()))', v_table);
    execute format('alter publication supabase_realtime add table public.%I', v_table);
  end loop;
end
$$;

-- Start with the members, each in a color of their own as long as there are enough.
insert into public.people (household_id, name, color)
select household_id, name,
  (enum_range(null::public.person_color))[1 + (position - 1) % 8]
from (
  select m.household_id,
    coalesce(nullif(trim(u.raw_user_meta_data ->> 'name'), ''),
      nullif(split_part(u.email, '@', 1), ''), 'Person') as name,
    row_number() over (partition by m.household_id order by u.created_at, u.id) as position
  from private.household_members m join auth.users u on u.id = m.user_id
) members;
