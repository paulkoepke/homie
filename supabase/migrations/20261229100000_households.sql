-- Several households can share the database. Every row belongs to one of them and only its members
-- can see it. Everything from before moves to the first household.

-- No grants: households are created in the dashboard. In the public schema, so that backups have them.
create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (trim(name) <> ''),
  created_at timestamptz not null default now()
);
alter table public.households enable row level security;
revoke all on public.households from anon, authenticated;
insert into public.households (name) values ('Homie');

alter table private.household_members
  add column household_id uuid references public.households (id) on delete cascade;
update private.household_members set household_id = (select id from public.households);
alter table private.household_members alter column household_id set not null;

-- Null for anyone without a household, which matches no row.
create function private.household_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select household_id from private.household_members where user_id = (select auth.uid());
$$;
revoke all on function private.household_id() from public;
grant execute on function private.household_id() to authenticated;

-- Every table gets the household. The default fills it in, so the app does not have to know it.
do $$
declare
  v_table text;
  v_policy record;
begin
  foreach v_table in array array[
    'categories', 'ingredients', 'recipes', 'recipe_ingredients', 'meal_plan',
    'list_items', 'todo_lists', 'todos', 'appointments', 'pets',
    'pet_weights', 'cars', 'homes', 'home_costs', 'push_subscriptions'
  ] loop
    execute format(
      'alter table public.%I add column household_id uuid references public.households (id) on delete cascade',
      v_table);
    execute format(
      'update public.%I set household_id = (select id from public.households)', v_table);
    execute format(
      'alter table public.%I alter column household_id set default private.household_id(),
        alter column household_id set not null', v_table);
    for v_policy in
      select policyname from pg_policies where schemaname = 'public' and tablename = v_table
    loop
      execute format('drop policy %I on public.%I', v_policy.policyname, v_table);
    end loop;
    -- Categories have their own below.
    if v_table <> 'categories' then
      execute format(
        'create policy "Members have full access to their household" on public.%I
          for all to authenticated
          using (household_id = (select private.household_id()))
          with check (household_id = (select private.household_id()))', v_table);
    end if;
  end loop;
end
$$;

create policy "Members can read" on public.categories
  for select to authenticated
  using (household_id = (select private.household_id()));
create policy "Members can insert" on public.categories
  for insert to authenticated
  with check (household_id = (select private.household_id()));
create policy "Members can update" on public.categories
  for update to authenticated
  using (household_id = (select private.household_id()))
  with check (household_id = (select private.household_id()));
create policy "Members can delete all but the fallback" on public.categories
  for delete to authenticated
  using (household_id = (select private.household_id()) and not is_fallback);

-- What was unique is now unique within a household.
alter table public.categories
  drop constraint categories_list_name_key,
  add unique (household_id, list, name);
drop index public.categories_one_fallback_per_list;
create unique index categories_one_fallback_per_list
  on public.categories (household_id, list) where is_fallback;
drop index public.ingredients_name_unique;
create unique index ingredients_name_unique
  on public.ingredients (household_id, lower(trim(name)));
alter table public.meal_plan
  drop constraint meal_plan_date_key,
  add unique (household_id, date);

-- Rows can only point to rows of the same household. "No action" instead of "restrict" lets a whole
-- household be deleted.
alter table public.categories add unique (id, household_id), add unique (id, list, household_id);
alter table public.ingredients add unique (id, household_id);
alter table public.recipes add unique (id, household_id);
alter table public.meal_plan add unique (id, household_id);
alter table public.todo_lists add unique (id, household_id);
alter table public.pets add unique (id, household_id);
alter table public.homes add unique (id, household_id);

alter table public.ingredients
  drop constraint ingredients_category_id_fkey,
  add constraint ingredients_category_id_fkey foreign key (category_id, household_id)
    references public.categories (id, household_id) on delete no action;
alter table public.recipe_ingredients
  drop constraint recipe_ingredients_recipe_id_fkey,
  drop constraint recipe_ingredients_ingredient_id_fkey,
  add constraint recipe_ingredients_recipe_id_fkey foreign key (recipe_id, household_id)
    references public.recipes (id, household_id) on delete cascade,
  add constraint recipe_ingredients_ingredient_id_fkey foreign key (ingredient_id, household_id)
    references public.ingredients (id, household_id) on delete no action;
alter table public.meal_plan
  drop constraint meal_plan_recipe_id_fkey,
  add constraint meal_plan_recipe_id_fkey foreign key (recipe_id, household_id)
    references public.recipes (id, household_id) on delete cascade;
alter table public.list_items
  drop constraint list_items_category_id_list_fkey,
  drop constraint list_items_ingredient_id_fkey,
  drop constraint list_items_meal_plan_id_fkey,
  drop constraint list_items_recipe_id_fkey,
  add constraint list_items_category_id_list_fkey foreign key (category_id, list, household_id)
    references public.categories (id, list, household_id) on delete no action,
  add constraint list_items_ingredient_id_fkey foreign key (ingredient_id, household_id)
    references public.ingredients (id, household_id) on delete set null (ingredient_id),
  add constraint list_items_meal_plan_id_fkey foreign key (meal_plan_id, household_id)
    references public.meal_plan (id, household_id) on delete set null (meal_plan_id),
  add constraint list_items_recipe_id_fkey foreign key (recipe_id, household_id)
    references public.recipes (id, household_id) on delete set null (recipe_id);
alter table public.categories drop constraint categories_id_list_key;
alter table public.todos
  drop constraint todos_list_id_fkey,
  add constraint todos_list_id_fkey foreign key (list_id, household_id)
    references public.todo_lists (id, household_id) on delete cascade;
alter table public.pet_weights
  drop constraint pet_weights_pet_id_fkey,
  add constraint pet_weights_pet_id_fkey foreign key (pet_id, household_id)
    references public.pets (id, household_id) on delete cascade;
alter table public.home_costs
  drop constraint home_costs_home_id_fkey,
  add constraint home_costs_home_id_fkey foreign key (home_id, household_id)
    references public.homes (id, household_id) on delete cascade;

-- Only the conflict target is new.
create or replace function public.set_item_category(p_item_id uuid, p_category_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_item public.list_items;
  v_ingredient_id uuid;
begin
  select * into v_item from public.list_items where id = p_item_id;
  if not found then
    raise exception 'List item % not found', p_item_id using errcode = 'P0002';
  end if;

  if v_item.ingredient_id is null then
    insert into public.ingredients (name, category_id)
    values (trim(v_item.name), p_category_id)
    on conflict (household_id, lower(trim(name))) do update set category_id = excluded.category_id
    returning id into v_ingredient_id;
  else
    v_ingredient_id := v_item.ingredient_id;
    update public.ingredients set category_id = p_category_id where id = v_ingredient_id;
  end if;

  update public.list_items
  set ingredient_id = v_ingredient_id, category_id = p_category_id
  where list = v_item.list
    and (
      ingredient_id = v_ingredient_id
      or (ingredient_id is null and lower(trim(name)) = lower(trim(v_item.name)))
    );
end;
$$;

-- Pictures belong to the household of the person who uploaded them.
create function private.is_in_my_household(p_user_id text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select from private.household_members
    where user_id::text = p_user_id and household_id = private.household_id()
  );
$$;
revoke all on function private.is_in_my_household(text) from public;
grant execute on function private.is_in_my_household(text) to authenticated;

drop policy "Household members have full access to recipe images" on storage.objects;
create policy "Members have full access to recipe images of their household" on storage.objects
  for all to authenticated
  using (bucket_id = 'recipe-images' and private.is_in_my_household(owner_id))
  with check (bucket_id = 'recipe-images' and private.is_in_my_household(owner_id));

drop function private.is_household_member();

-- Pets are now created in the app.
alter table public.pets add column created_at timestamptz not null default now();
grant insert, update, delete on public.pets to authenticated;

-- Reminders only go to the devices of the household.
create or replace function private.send_due_reminders() returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_url text := (select decrypted_secret from vault.decrypted_secrets where name = 'push_url');
  v_secret text := (select decrypted_secret from vault.decrypted_secrets where name = 'push_secret');
  v_today date := (now() at time zone 'Europe/Berlin')::date;
  v_due record;
begin
  if v_url is null or v_secret is null then return; end if;

  -- Earlier answers list the devices that no longer accept notifications.
  delete from public.push_subscriptions
  where endpoint in (
    select jsonb_array_elements_text(
      case when content is json object then content::jsonb -> 'gone' end)
    from net._http_response
    where status_code = 200);

  for v_due in
    with reminders as (
      select id, household_id, title, date, time,
        -- In local time, so that a day before keeps the time across DST.
        (date + coalesce(time, '09:00') - make_interval(mins => remind_before))
          at time zone 'Europe/Berlin' as remind_at
      from public.appointments
      where remind_before is not null
    ), sent as (
      insert into private.sent_reminders (appointment_id, remind_at)
      select id, remind_at from reminders
      -- Late ones are only worth sending after a short outage.
      where remind_at <= now() and remind_at > now() - interval '1 hour'
      on conflict (appointment_id) do update set remind_at = excluded.remind_at
        where sent_reminders.remind_at <> excluded.remind_at
      returning appointment_id
    )
    select reminders.* from reminders join sent on sent.appointment_id = reminders.id
  loop
    perform net.http_post(
      url => v_url,
      headers => jsonb_build_object(
        'Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_secret),
      body => jsonb_build_object(
        'notification', jsonb_build_object(
          'title', v_due.title,
          'body', concat_ws(', ',
            case v_due.date - v_today
              when 0 then 'Heute'
              when 1 then 'Morgen'
              else to_char(v_due.date, 'DD.MM.YYYY')
            end,
            to_char(v_due.time, 'HH24:MI" Uhr"')),
          'tag', v_due.id,
          'url', '/appointments'),
        'subscriptions', (
          select jsonb_agg(jsonb_build_object(
            'endpoint', endpoint,
            'keys', jsonb_build_object('p256dh', p256dh, 'auth', auth)))
          from public.push_subscriptions
          where household_id = v_due.household_id)),
      timeout_milliseconds => 30000)
    where exists (
      select from public.push_subscriptions where household_id = v_due.household_id);
  end loop;
end
$$;

-- A new household starts with the default sections and ingredients and an empty home.
create function private.fill_new_household() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.categories (household_id, list, name, sort_order, is_fallback)
  select new.id, v.list::public.shopping_list, v.name, v.sort_order, v.is_fallback
  from (values
    ('supermarket', 'Obst & Gemüse', 10, false),
    ('supermarket', 'Brot & Backwaren', 20, false),
    ('supermarket', 'Frühstück & Aufstriche', 30, false),
    ('supermarket', 'Nudeln, Reis & Getreide', 40, false),
    ('supermarket', 'Konserven & Soßen', 50, false),
    ('supermarket', 'Gewürze, Öl & Backzutaten', 60, false),
    ('supermarket', 'Fleisch, Wurst & Fisch', 70, false),
    ('supermarket', 'Käse, Milch & Eier', 80, false),
    ('supermarket', 'Süßes & Snacks', 90, false),
    ('supermarket', 'Getränke', 100, false),
    ('supermarket', 'Haushalt', 110, false),
    ('supermarket', 'Sonstiges', 120, true),
    ('supermarket', 'Tiefkühl', 130, false),
    ('drugstore', 'Gesicht & Körper', 10, false),
    ('drugstore', 'Haare', 20, false),
    ('drugstore', 'Zähne', 30, false),
    ('drugstore', 'Hygiene', 40, false),
    ('drugstore', 'Gesundheit', 50, false),
    ('drugstore', 'Papier', 60, false),
    ('drugstore', 'Waschen & Putzen', 70, false),
    ('drugstore', 'Sonstiges', 80, true)
  ) as v (list, name, sort_order, is_fallback);

  insert into public.ingredients (household_id, name, category_id, default_unit, is_pantry)
  select new.id, v.name, c.id, v.default_unit::public.unit, v.is_pantry
  from (values
    ('Zwiebeln', 'Obst & Gemüse', 'piece', false),
    ('Knoblauch', 'Obst & Gemüse', 'clove', false),
    ('Kartoffeln', 'Obst & Gemüse', 'g', false),
    ('Karotten', 'Obst & Gemüse', 'piece', false),
    ('Tomaten', 'Obst & Gemüse', 'piece', false),
    ('Kirschtomaten', 'Obst & Gemüse', 'g', false),
    ('Paprika', 'Obst & Gemüse', 'piece', false),
    ('Zucchini', 'Obst & Gemüse', 'piece', false),
    ('Aubergine', 'Obst & Gemüse', 'piece', false),
    ('Gurke', 'Obst & Gemüse', 'piece', false),
    ('Brokkoli', 'Obst & Gemüse', 'piece', false),
    ('Blumenkohl', 'Obst & Gemüse', 'piece', false),
    ('Champignons', 'Obst & Gemüse', 'g', false),
    ('Lauch', 'Obst & Gemüse', 'piece', false),
    ('Frühlingszwiebeln', 'Obst & Gemüse', 'bunch', false),
    ('Spinat', 'Obst & Gemüse', 'g', false),
    ('Salat', 'Obst & Gemüse', 'piece', false),
    ('Rucola', 'Obst & Gemüse', 'g', false),
    ('Süßkartoffeln', 'Obst & Gemüse', 'piece', false),
    ('Kürbis', 'Obst & Gemüse', 'piece', false),
    ('Ingwer', 'Obst & Gemüse', 'piece', false),
    ('Zitronen', 'Obst & Gemüse', 'piece', false),
    ('Limetten', 'Obst & Gemüse', 'piece', false),
    ('Äpfel', 'Obst & Gemüse', 'piece', false),
    ('Bananen', 'Obst & Gemüse', 'piece', false),
    ('Avocado', 'Obst & Gemüse', 'piece', false),
    ('Petersilie', 'Obst & Gemüse', 'bunch', false),
    ('Basilikum', 'Obst & Gemüse', 'bunch', false),
    ('Koriander', 'Obst & Gemüse', 'bunch', false),
    ('Brot', 'Brot & Backwaren', 'piece', false),
    ('Brötchen', 'Brot & Backwaren', 'piece', false),
    ('Toast', 'Brot & Backwaren', 'pack', false),
    ('Wraps', 'Brot & Backwaren', 'pack', false),
    ('Burgerbrötchen', 'Brot & Backwaren', 'pack', false),
    ('Haferflocken', 'Frühstück & Aufstriche', 'pack', false),
    ('Müsli', 'Frühstück & Aufstriche', 'pack', false),
    ('Honig', 'Frühstück & Aufstriche', 'jar', false),
    ('Marmelade', 'Frühstück & Aufstriche', 'jar', false),
    ('Spaghetti', 'Nudeln, Reis & Getreide', 'g', false),
    ('Nudeln', 'Nudeln, Reis & Getreide', 'g', false),
    ('Lasagneplatten', 'Nudeln, Reis & Getreide', 'pack', false),
    ('Reis', 'Nudeln, Reis & Getreide', 'g', false),
    ('Couscous', 'Nudeln, Reis & Getreide', 'g', false),
    ('Gnocchi', 'Nudeln, Reis & Getreide', 'pack', false),
    ('Rote Linsen', 'Nudeln, Reis & Getreide', 'g', false),
    ('Gehackte Tomaten', 'Konserven & Soßen', 'can', false),
    ('Passierte Tomaten', 'Konserven & Soßen', 'pack', false),
    ('Tomatenmark', 'Konserven & Soßen', 'tbsp', true),
    ('Kokosmilch', 'Konserven & Soßen', 'can', false),
    ('Kidneybohnen', 'Konserven & Soßen', 'can', false),
    ('Kichererbsen', 'Konserven & Soßen', 'can', false),
    ('Mais', 'Konserven & Soßen', 'can', false),
    ('Thunfisch', 'Konserven & Soßen', 'can', false),
    ('Pesto', 'Konserven & Soßen', 'jar', false),
    ('Sojasoße', 'Konserven & Soßen', 'tbsp', true),
    ('Senf', 'Konserven & Soßen', 'tsp', true),
    ('Ketchup', 'Konserven & Soßen', 'tbsp', true),
    ('Salz', 'Gewürze, Öl & Backzutaten', null, true),
    ('Pfeffer', 'Gewürze, Öl & Backzutaten', null, true),
    ('Olivenöl', 'Gewürze, Öl & Backzutaten', 'tbsp', true),
    ('Rapsöl', 'Gewürze, Öl & Backzutaten', 'tbsp', true),
    ('Essig', 'Gewürze, Öl & Backzutaten', 'tbsp', true),
    ('Mehl', 'Gewürze, Öl & Backzutaten', 'g', true),
    ('Zucker', 'Gewürze, Öl & Backzutaten', 'g', true),
    ('Gemüsebrühe', 'Gewürze, Öl & Backzutaten', 'tsp', true),
    ('Paprikapulver', 'Gewürze, Öl & Backzutaten', 'tsp', true),
    ('Currypulver', 'Gewürze, Öl & Backzutaten', 'tsp', true),
    ('Oregano', 'Gewürze, Öl & Backzutaten', 'tsp', true),
    ('Kreuzkümmel', 'Gewürze, Öl & Backzutaten', 'tsp', true),
    ('Backpulver', 'Gewürze, Öl & Backzutaten', 'pack', true),
    ('Hackfleisch', 'Fleisch, Wurst & Fisch', 'g', false),
    ('Hähnchenbrust', 'Fleisch, Wurst & Fisch', 'g', false),
    ('Speck', 'Fleisch, Wurst & Fisch', 'g', false),
    ('Schinken', 'Fleisch, Wurst & Fisch', 'pack', false),
    ('Lachs', 'Fleisch, Wurst & Fisch', 'g', false),
    ('Milch', 'Käse, Milch & Eier', 'l', false),
    ('Eier', 'Käse, Milch & Eier', 'piece', false),
    ('Butter', 'Käse, Milch & Eier', 'g', false),
    ('Sahne', 'Käse, Milch & Eier', 'ml', false),
    ('Schmand', 'Käse, Milch & Eier', 'pack', false),
    ('Joghurt', 'Käse, Milch & Eier', 'g', false),
    ('Quark', 'Käse, Milch & Eier', 'g', false),
    ('Parmesan', 'Käse, Milch & Eier', 'g', false),
    ('Mozzarella', 'Käse, Milch & Eier', 'pack', false),
    ('Feta', 'Käse, Milch & Eier', 'pack', false),
    ('Geriebener Käse', 'Käse, Milch & Eier', 'pack', false),
    ('Frischkäse', 'Käse, Milch & Eier', 'pack', false),
    ('TK-Erbsen', 'Tiefkühl', 'g', false),
    ('TK-Spinat', 'Tiefkühl', 'g', false),
    ('TK-Beeren', 'Tiefkühl', 'g', false),
    ('TK-Pizza', 'Tiefkühl', 'piece', false)
  ) as v (name, category, default_unit, is_pantry)
  join public.categories c
    on c.household_id = new.id and c.list = 'supermarket' and c.name = v.category;

  insert into public.homes (household_id) values (new.id);
  return null;
end
$$;
revoke all on function private.fill_new_household() from public;
create trigger fill_new_household after insert on public.households
  for each row execute function private.fill_new_household();
