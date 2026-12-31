-- Constraints and delete behavior.
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-000000000001', 'member@pgtap.example');
-- Start empty, rolled back at the end.
delete from public.households;
insert into public.households (id, name) values ('a0000000-0000-0000-0000-000000000001', 'Pgtap');
insert into private.household_members (user_id, household_id)
  values ('00000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001');
-- Also counts for the inserts below, which are not limited by any policy.
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000001"}';

select results_eq(
  'select list::text, count(*) from public.categories where is_fallback group by list order by 1',
  $$values ('drugstore', 1::bigint), ('hardware_store', 1::bigint), ('other', 1::bigint), ('supermarket', 1::bigint)$$,
  'each kind of list has one fallback category');

insert into public.ingredients (id, name, category_id)
select '20000000-0000-0000-0000-000000000001', 'Tomate', id
from public.categories where name = 'Obst & Gemüse';
insert into public.recipes (id, name) values
  ('10000000-0000-0000-0000-000000000001', 'Pasta'),
  ('10000000-0000-0000-0000-000000000002', 'Salat');
insert into public.recipe_ingredients (recipe_id, ingredient_id, amount, unit) values
  ('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 400, 'g');
insert into public.meal_plan (id, date, recipe_id) values
  ('30000000-0000-0000-0000-000000000001', '2027-01-04', '10000000-0000-0000-0000-000000000001');
insert into public.list_items (id, list, name, ingredient_id, category_id, amount, unit, meal_plan_id, recipe_id)
select '40000000-0000-0000-0000-000000000001', 'supermarket', 'Tomate',
  '20000000-0000-0000-0000-000000000001', id, 400, 'g',
  '30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001'
from public.categories where name = 'Obst & Gemüse';

select throws_ok(
  $$insert into public.ingredients (name, category_id) select ' tomate ', id from public.categories limit 1$$,
  '23505', null, 'ingredient names are unique regardless of case and spaces');
select throws_ok(
  $$insert into public.meal_plan (date, recipe_id) values ('2027-01-04', '10000000-0000-0000-0000-000000000002')$$,
  '23505', null, 'only one meal per day');
select throws_ok(
  $$insert into public.list_items (list, name, category_id)
    select 'drugstore', 'x', id from public.categories where name = 'Tiefkühl'$$,
  '23503', null, 'an item cannot use a category of another kind of list');
select throws_ok(
  $$insert into public.list_items (list, name, category_id, unit)
    select list, 'x', id, 'g' from public.categories limit 1$$,
  '23514', null, 'a unit needs an amount');
select throws_ok(
  $$insert into public.list_items (list, name, category_id, amount)
    select list, 'x', id, 0 from public.categories limit 1$$,
  '23514', null, 'amounts are positive');
select throws_ok(
  $$insert into public.recipes (name) values ('  ')$$,
  '23514', null, 'names cannot be blank');
select lives_ok(
  $$insert into public.list_items (list, name, category_id)
    select list, 'Geschenkpapier', id from public.categories where is_fallback and list = 'drugstore'$$,
  'free items need neither ingredient nor amount');
select throws_ok(
  $$delete from public.ingredients where name = 'Tomate'$$,
  '23503', null, 'an ingredient used by a recipe cannot be deleted');
select throws_ok(
  $$delete from public.categories where name = 'Obst & Gemüse'$$,
  '23503', null, 'a category in use cannot be deleted');

delete from public.recipes where name = 'Pasta';
select is_empty('select * from public.recipe_ingredients', 'deleting a recipe removes its ingredients');
select is_empty('select * from public.meal_plan', 'deleting a recipe removes its planned days');
select results_eq(
  $$select name, meal_plan_id, recipe_id from public.list_items where id = '40000000-0000-0000-0000-000000000001'$$,
  $$values ('Tomate', null::uuid, null::uuid)$$,
  'list items survive a deleted recipe');

delete from public.ingredients where name = 'Tomate';
select results_eq(
  $$select name, ingredient_id from public.list_items where id = '40000000-0000-0000-0000-000000000001'$$,
  $$values ('Tomate', null::uuid)$$,
  'list items survive a deleted ingredient');

select * from finish();
rollback;
