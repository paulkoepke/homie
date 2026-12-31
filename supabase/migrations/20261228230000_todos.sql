-- Todo lists, each with its own todos.
create table public.todo_lists (
  id uuid primary key default gen_random_uuid(),
  name text not null check (trim(name) <> ''),
  created_at timestamptz not null default now()
);

create table public.todos (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.todo_lists (id) on delete cascade,
  title text not null check (trim(title) <> ''),
  -- Null while the todo is still open.
  done_at timestamptz,
  created_at timestamptz not null default now()
);
create index todos_list_id_idx on public.todos (list_id);

revoke all on public.todo_lists, public.todos from anon, authenticated;
grant select, insert, update, delete on public.todo_lists, public.todos to authenticated;

alter table public.todo_lists enable row level security;
alter table public.todos enable row level security;

create policy "Household members have full access" on public.todo_lists
  for all to authenticated
  using ((select private.is_household_member()))
  with check ((select private.is_household_member()));

create policy "Household members have full access" on public.todos
  for all to authenticated
  using ((select private.is_household_member()))
  with check ((select private.is_household_member()));

alter publication supabase_realtime add table public.todo_lists, public.todos;
