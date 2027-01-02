-- Two households: neither can see, change or point to anything of the other.
begin;
create extension if not exists pgtap with schema extensions;
select plan(30);

-- Start empty, rolled back at the end.
delete from public.households;
delete from net.http_request_queue;
delete from vault.secrets where name in ('push_url', 'push_secret');

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@pgtap.example'),
  ('00000000-0000-0000-0000-00000000000b', 'b@pgtap.example');
insert into public.households (id, name) values
  ('a0000000-0000-0000-0000-00000000000a', 'A'), ('a0000000-0000-0000-0000-00000000000b', 'B');
insert into private.household_members (user_id, household_id) values
  ('00000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-00000000000b', 'a0000000-0000-0000-0000-00000000000b');

select results_eq(
  $$select h.name,
      (select count(*) from public.categories where household_id = h.id),
      (select count(*) from public.ingredients where household_id = h.id),
      (select count(*) from public.homes where household_id = h.id),
      (select string_agg(name, ', ' order by kind) from public.shopping_lists where household_id = h.id)
    from public.households h order by 1$$,
  $$values
    ('A', 31::bigint, 91::bigint, 1::bigint, 'Supermarkt, Drogerie, Baumarkt'),
    ('B', 31::bigint, 91::bigint, 1::bigint, 'Supermarkt, Drogerie, Baumarkt')$$,
  'new households start with the defaults');

-- Signs in as the member of a household.
create function pg_temp.sign_in(p_household text) returns void language sql as $$
  select set_config('request.jwt.claims',
    format('{"sub": "00000000-0000-0000-0000-00000000000%s", "role": "authenticated"}', p_household), true)
$$;

create temp view household_tables as
  select tablename::text as name from pg_tables
  where schemaname = 'public' and tablename <> 'households';
grant select on household_tables to authenticated;

select is_empty(
  $$select name from household_tables where not exists (
      select from pg_attribute where attrelid = ('public.' || name)::regclass
        and attname = 'household_id' and attnotnull)$$,
  'every table has a household');

-- Both households get a row in every table, on the same day and with the same names.
create function pg_temp.fill() returns void language sql as $$
  insert into public.recipes (name) values ('Pasta');
  insert into public.recipe_ingredients (recipe_id, ingredient_id)
    select r.id, i.id from public.recipes r join public.ingredients i using (household_id)
    where household_id = private.household_id() and i.name = 'Nudeln';
  insert into public.meal_plan (date, recipe_id)
    select '2027-01-04', id from public.recipes where household_id = private.household_id();
  insert into public.list_items (list_id, list, name, category_id)
    select l.id, l.kind, 'Kerzen', c.id from public.shopping_lists l
    join public.categories c on c.household_id = l.household_id and c.list = l.kind
    where l.household_id = private.household_id() and c.is_fallback;
  insert into public.todo_lists (name) values ('Garten');
  insert into public.todos (list_id, title)
    select id, 'Gießen' from public.todo_lists where household_id = private.household_id();
  insert into public.appointments (title, date, time, remind_before)
    select 'Kino', now() at time zone 'Europe/Berlin', now() at time zone 'Europe/Berlin', 0;
  insert into public.pets (name) values ('Tier');
  insert into public.pet_weights (pet_id, date, kilograms)
    select id, '2027-01-04', 4 from public.pets where household_id = private.household_id();
  insert into public.pet_treatments (pet_id, name)
    select id, 'Wurmkur' from public.pets where household_id = private.household_id();
  insert into public.pet_vaccinations (pet_id, date, diseases)
    select id, '2027-01-04', '{rabies}' from public.pets where household_id = private.household_id();
  insert into public.cars (name) values ('Auto');
  insert into public.contacts (first_name) values ('Alex');
  insert into public.chat_messages (text) values ('Hallo');
  insert into public.people (name, color) values ('Alex', 'blue');
  insert into public.vacation_allowances (person_id, year, days)
    select id, 2027, 30 from public.people where household_id = private.household_id();
  insert into public.vacations (person_id, start_date, end_date)
    select id, '2027-01-04', '2027-01-08' from public.people
    where household_id = private.household_id();
  insert into public.home_cost_types (home_id, name)
    select id, 'Wasser' from public.homes where household_id = private.household_id();
  insert into public.home_costs (type_id, date, amount)
    select id, '2027-01-04', 1 from public.home_cost_types where household_id = private.household_id();
  insert into public.expense_lists (name) values ('Urlaub');
  insert into public.expense_members (list_id, name)
    select id, 'Alex' from public.expense_lists where household_id = private.household_id();
  insert into public.expenses (list_id, member_id, title, amount, date)
    select list_id, id, 'Kaffee', 5, '2027-01-04' from public.expense_members
    where household_id = private.household_id();
  insert into public.subscriptions (name, start_date) values ('Musik', '2027-01-04');
  insert into public.subscription_prices (subscription_id, date, amount)
    select id, '2027-01-04', 5 from public.subscriptions where household_id = private.household_id();
  insert into public.countdowns (title, date) values ('Silvester', '2028-01-01');
  insert into public.meters (name, kind, unit) values ('Strom', 'electricity', 'kWh');
  insert into public.meter_readings (meter_id, date, value)
    select id, '2027-01-04', 5 from public.meters where household_id = private.household_id();
  insert into public.identity_documents (kind, expiry_date) values ('passport', '2030-01-04');
  insert into public.health_profiles (birthday) values ('1980-05-01');
  insert into public.health_checks (check_id) values ('skin');
  insert into public.vaccinations (date, diseases) values ('2027-01-04', '{tetanus}');
  insert into public.vaccine_settings (disease) values ('polio');
  insert into public.push_subscriptions (endpoint, p256dh, auth)
    values ('https://push.example/' || right(auth.uid()::text, 1), 'k', 'a');
$$;
select pg_temp.sign_in('a');
select lives_ok('select pg_temp.fill()', 'household A can have a row in every table');
select pg_temp.sign_in('b');
select lives_ok('select pg_temp.fill()', 'household B can have the same');

-- Number of rows of a household that a command reaches. Not being allowed at all counts as none.
create function pg_temp.reach(p_command text, p_household text) returns table (name text, n bigint)
language plpgsql as $$
begin
  for name in select t.name from household_tables t loop
    begin
      execute format(p_command, name, 'a0000000-0000-0000-0000-00000000000' || p_household) into n;
    exception when insufficient_privilege then n := 0;
    end;
    return next;
  end loop;
end
$$;
create temp table own_rows as
  select * from pg_temp.reach('select count(*) from public.%I where household_id = %L', 'a');
select is_empty('select name from own_rows where n = 0', 'the test covers every table');
create temp table foreign_rows (name text, data jsonb);
do $$
declare v_table text;
begin
  for v_table in select name from household_tables loop
    execute format(
      'insert into foreign_rows select %L, to_jsonb(t) from public.%I t
       where household_id = %L limit 1', v_table, v_table, 'a0000000-0000-0000-0000-00000000000a');
  end loop;
end
$$;
grant select on own_rows, foreign_rows to authenticated;

set local role authenticated;
select is_empty(
  $$select name from pg_temp.reach('select count(*) from public.%I where household_id = %L', 'b') where n = 0$$,
  'members see their own rows');
select is_empty(
  $$select name from pg_temp.reach('select count(*) from public.%I where household_id = %L', 'a') where n > 0$$,
  'members see no rows of others');
select is_empty(
  $$select name from pg_temp.reach('select count(*) from public.%I where household_id <> %L', 'b') where n > 0$$,
  'without exception');
select is_empty(
  $$select name from pg_temp.reach(
      'with t as (delete from public.%I where household_id = %L returning 1) select count(*) from t', 'a')
    where n > 0$$,
  'members cannot delete rows of others');
select is_empty(
  $$select name from pg_temp.reach(
      'with t as (update public.%I set household_id = private.household_id() where household_id = %L returning 1)
       select count(*) from t', 'a')
    where n > 0$$,
  'members cannot take over rows of others');

create function pg_temp.insert_results() returns setof text language plpgsql as $$
declare v_row record;
begin
  for v_row in select * from foreign_rows loop
    begin
      execute format(
        'insert into public.%1$I select * from jsonb_populate_record(null::public.%1$I, $1)', v_row.name)
      using v_row.data;
      return next v_row.name || ' worked';
    exception
      when insufficient_privilege then null;
      when others then return next v_row.name || ' ' || sqlerrm;
    end;
  end loop;
end
$$;
select is_empty('select pg_temp.insert_results()', 'members cannot add rows for others');
select throws_ok(
  $$update public.recipes set household_id = 'a0000000-0000-0000-0000-00000000000a'$$,
  '42501', null, 'members cannot give rows away');
select throws_ok('select * from public.households', '42501', null, 'members cannot read the households');

-- Even with a known id, nothing can point to another household.
select throws_ok(
  $$update public.appointments set person_id = (data ->> 'id')::uuid from foreign_rows where name = 'people'$$,
  '23503', null, 'appointments cannot belong to people of others');
select throws_ok(
  $$update public.appointments set car_id = (data ->> 'id')::uuid from foreign_rows where name = 'cars'$$,
  '23503', null, 'or to cars of others');
select throws_ok(
  $$update public.identity_documents set person_id = (data ->> 'id')::uuid from foreign_rows where foreign_rows.name = 'people'$$,
  '23503', null, 'documents cannot belong to people of others');
select throws_ok(
  $$insert into public.meal_plan (date, recipe_id)
    select '2027-01-05', (data ->> 'id')::uuid from foreign_rows where name = 'recipes'$$,
  '23503', null, 'recipes of others cannot be planned');
select throws_ok(
  $$insert into public.list_items (list_id, list, name, category_id)
    select (f.data ->> 'id')::uuid, c.list, 'x', c.id from foreign_rows f
    join public.categories c on c.list::text = f.data ->> 'kind' and c.is_fallback
    where f.name = 'shopping_lists'$$,
  '23503', null, 'items cannot be put on lists of others');
select throws_ok(
  $$select public.save_recipe('x', '', jsonb_build_array(jsonb_build_object('ingredient_id', data ->> 'id')))
    from foreign_rows where name = 'ingredients'$$,
  '23503', null, 'recipes cannot use ingredients of others');
select throws_ok(
  $$select public.save_recipe('x', '', '[]', (data ->> 'id')::uuid) from foreign_rows where name = 'recipes'$$,
  'P0002', null, 'recipes of others cannot be saved');
select throws_ok(
  $$select public.set_item_category((data ->> 'id')::uuid, (data ->> 'category_id')::uuid)
    from foreign_rows where name = 'list_items'$$,
  'P0002', null, 'items of others cannot be moved');
select lives_ok(
  $$select public.set_item_category(i.id, c.id) from public.list_items i
    join public.categories c on c.list = i.list and c.name = 'Haushalt'$$,
  'the catalog is separate');

-- Pictures
select lives_ok(
  $$insert into storage.objects (bucket_id, name, owner_id)
    values ('recipe-images', 'a0000000-0000-0000-0000-00000000000b/pgtap.jpg', '00000000-0000-0000-0000-00000000000b')$$,
  'members can upload pictures');
select throws_ok(
  $$insert into storage.objects (bucket_id, name, owner_id)
    values ('recipe-images', 'a0000000-0000-0000-0000-00000000000a/pgtap.jpg', '00000000-0000-0000-0000-00000000000b')$$,
  '42501', null, 'but not for others');
select results_eq(
  'select name from storage.objects', $$values ('a0000000-0000-0000-0000-00000000000b/pgtap.jpg')$$, 'members see their pictures');
select pg_temp.sign_in('a');
select is_empty('select name from storage.objects', 'others do not');
reset role;

-- Reminders
select vault.create_secret('https://app.example/api/send-push', 'push_url');
select vault.create_secret('s3cret', 'push_secret');
update public.appointments set title = household_id::text;
select private.send_due_reminders();
select results_eq(
  $$select right(convert_from(body, 'utf8')::jsonb #>> '{notification,title}', 1),
      convert_from(body, 'utf8')::jsonb #>> '{subscriptions}' like '%push.example/a%',
      convert_from(body, 'utf8')::jsonb #>> '{subscriptions}' like '%push.example/b%'
    from net.http_request_queue order by 1$$,
  $$values ('a', true, false), ('b', false, true)$$,
  'reminders only go to the own household');

select lives_ok(
  $$delete from public.households where name = 'A'$$, 'a household can be deleted with everything in it');
select is_empty(
  $$select name from pg_temp.reach('select count(*) from public.%I where household_id = %L', 'a') where n > 0$$,
  'nothing of it is left');
select is_empty(
  $$select name from pg_temp.reach('select count(*) from public.%I where household_id = %L', 'b') where n = 0$$,
  'the other one keeps everything');

select * from finish();
rollback;
