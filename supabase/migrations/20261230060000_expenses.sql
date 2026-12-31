-- Shared expenses: who paid what, to split it equally between everyone in the list.
create table public.expense_lists (
  id uuid primary key default gen_random_uuid(),
  name text not null check (trim(name) <> ''),
  created_at timestamptz not null default now(),
  household_id uuid not null default private.household_id()
    references public.households (id) on delete cascade,
  unique (id, household_id)
);
create index expense_lists_household_id_idx on public.expense_lists (household_id);

-- Only names, so that guests can take part who are not in the household.
create table public.expense_members (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null,
  name text not null check (trim(name) <> ''),
  created_at timestamptz not null default now(),
  household_id uuid not null default private.household_id()
    references public.households (id) on delete cascade,
  unique (id, list_id),
  foreign key (list_id, household_id)
    references public.expense_lists (id, household_id) on delete cascade
);
create index expense_members_list_id_idx on public.expense_members (list_id);
create index expense_members_household_id_idx on public.expense_members (household_id);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null,
  -- Who paid. Members with expenses cannot be deleted, only the whole list.
  member_id uuid not null,
  -- Only set when someone pays their debt to someone else, which is not split.
  to_member_id uuid,
  title text not null default '',
  amount numeric(10, 2) not null check (amount > 0),
  date date not null,
  created_at timestamptz not null default now(),
  household_id uuid not null default private.household_id()
    references public.households (id) on delete cascade,
  foreign key (list_id, household_id)
    references public.expense_lists (id, household_id) on delete cascade,
  foreign key (member_id, list_id) references public.expense_members (id, list_id),
  foreign key (to_member_id, list_id) references public.expense_members (id, list_id),
  constraint expenses_title check (to_member_id is not null or trim(title) <> ''),
  constraint expenses_to_other check (to_member_id <> member_id)
);
create index expenses_list_id_idx on public.expenses (list_id);
create index expenses_member_id_idx on public.expenses (member_id);
create index expenses_to_member_id_idx on public.expenses (to_member_id);
create index expenses_household_id_idx on public.expenses (household_id);

do $$
declare
  v_table text;
begin
  foreach v_table in array array['expense_lists', 'expense_members', 'expenses'] loop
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
