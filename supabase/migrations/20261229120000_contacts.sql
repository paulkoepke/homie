-- People and companies the household knows.
create table public.contacts (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default private.household_id()
    references public.households (id) on delete cascade,
  first_name text not null default '',
  last_name text not null default '',
  phone text not null default '',
  email text not null default '',
  address text not null default '',
  note text not null default '',
  created_at timestamptz not null default now(),
  -- Companies only have one of the names.
  constraint contacts_name_not_blank check (trim(first_name || last_name) <> '')
);
create index contacts_household_id_idx on public.contacts (household_id);

revoke all on public.contacts from anon, authenticated;
grant select, insert, update, delete on public.contacts to authenticated;

alter table public.contacts enable row level security;

create policy "Members have full access to their household" on public.contacts
  for all to authenticated
  using (household_id = (select private.household_id()))
  with check (household_id = (select private.household_id()));

alter publication supabase_realtime add table public.contacts;
