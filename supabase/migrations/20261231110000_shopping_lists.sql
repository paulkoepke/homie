-- Any number of shopping lists. The kind says which sections a list has. Lists of the same kind share
-- them, and deleting a list keeps them, because the ingredients belong to them.
-- The default lists are fixed: the ingredients of meals always go on the supermarket list.
create table public.shopping_lists (
  id uuid primary key default gen_random_uuid(),
  name text not null check (trim(name) <> ''),
  kind public.shopping_list not null,
  -- One each for supermarket, drugstore and hardware store. Cannot be renamed or deleted.
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  household_id uuid not null default private.household_id()
    references public.households (id) on delete cascade,
  -- Target of the composite foreign key in list_items.
  unique (id, kind, household_id)
);
create index shopping_lists_household_id_idx on public.shopping_lists (household_id);
create unique index shopping_lists_one_default_per_kind
  on public.shopping_lists (household_id, kind) where is_default;

revoke all on public.shopping_lists from anon, authenticated;
-- The kind is fixed once a list exists.
grant select, insert, delete on public.shopping_lists to authenticated;
grant update (name) on public.shopping_lists to authenticated;
alter table public.shopping_lists enable row level security;
create policy "Members can read" on public.shopping_lists
  for select to authenticated
  using (household_id = (select private.household_id()));
create policy "Members can insert all but the default lists" on public.shopping_lists
  for insert to authenticated
  with check (household_id = (select private.household_id()) and not is_default);
create policy "Members can update all but the default lists" on public.shopping_lists
  for update to authenticated
  using (household_id = (select private.household_id()) and not is_default)
  with check (household_id = (select private.household_id()) and not is_default);
create policy "Members can delete all but the default lists" on public.shopping_lists
  for delete to authenticated
  using (household_id = (select private.household_id()) and not is_default);
alter publication supabase_realtime add table public.shopping_lists;

-- The lists every household starts with. The sections of supermarkets and drugstores are filled in by
-- private.fill_new_household().
create function private.add_default_lists(p_household_id uuid) returns void
language sql security definer set search_path = '' as $$
  insert into public.categories (household_id, list, name, sort_order, is_fallback)
  select p_household_id, v.list::public.shopping_list, v.name, v.sort_order, v.is_fallback
  from (values
    ('hardware_store', 'Garten', 10, false),
    ('hardware_store', 'Farben & Tapeten', 20, false),
    ('hardware_store', 'Holz & Platten', 30, false),
    ('hardware_store', 'Boden & Fliesen', 40, false),
    ('hardware_store', 'Bad & Sanitär', 50, false),
    ('hardware_store', 'Elektro & Licht', 60, false),
    ('hardware_store', 'Werkzeug', 70, false),
    ('hardware_store', 'Schrauben & Kleinteile', 80, false),
    ('hardware_store', 'Sonstiges', 90, true),
    ('other', 'Sonstiges', 10, true)
  ) as v (list, name, sort_order, is_fallback);

  insert into public.shopping_lists (household_id, name, kind, is_default) values
    (p_household_id, 'Supermarkt', 'supermarket', true),
    (p_household_id, 'Drogerie', 'drugstore', true),
    (p_household_id, 'Baumarkt', 'hardware_store', true);
$$;
revoke all on function private.add_default_lists(uuid) from public;

select private.add_default_lists(id) from public.households;

create function private.fill_new_household_lists() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.add_default_lists(new.id);
  return null;
end
$$;
revoke all on function private.fill_new_household_lists() from public;
create trigger fill_new_household_lists after insert on public.households
  for each row execute function private.fill_new_household_lists();

-- Items belong to a list, whose kind has to match their section.
alter table public.list_items add column list_id uuid;
update public.list_items i set list_id = l.id
from public.shopping_lists l
where l.household_id = i.household_id and l.kind = i.list and l.is_default;
alter table public.list_items
  alter column list_id set not null,
  add constraint list_items_list_id_fkey foreign key (list_id, list, household_id)
    references public.shopping_lists (id, kind, household_id) on delete cascade;
create index list_items_list_id_idx on public.list_items (list_id);

-- Older versions of the app, also changes they still have to send, only know the kind.
create function private.fill_list_id() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.list_id := (
    select id from public.shopping_lists
    where household_id = new.household_id and kind = new.list and is_default);
  return new;
end
$$;
revoke all on function private.fill_list_id() from public;
create trigger fill_list_id before insert on public.list_items
  for each row when (new.list_id is null) execute function private.fill_list_id();
