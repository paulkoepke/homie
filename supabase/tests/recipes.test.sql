-- save_recipe() and the default ingredients.
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000001', 'member@pgtap.example'),
  ('00000000-0000-0000-0000-000000000002', 'stranger@pgtap.example');
-- Start empty, rolled back at the end.
delete from public.households;
insert into public.households (id, name) values ('a0000000-0000-0000-0000-000000000001', 'Pgtap');
insert into private.household_members (user_id, household_id)
  values ('00000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001');
-- Also counts for the inserts below, which are not limited by any policy.
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000001"}';

select is(
  (select count(*) from public.ingredients), 91::bigint, 'all default ingredients found their category');

create function pg_temp.item(p_name text, p_amount numeric, p_unit text) returns jsonb
language sql security definer as $$
  select jsonb_build_object('ingredient_id', id, 'amount', p_amount, 'unit', p_unit)
  from public.ingredients where name = p_name
$$;

set local role anon;
select throws_ok($$select public.save_recipe('x', '', '[]')$$, '42501', null, 'anon cannot save recipes');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000002", "role": "authenticated"}';
select throws_ok($$select public.save_recipe('x', '', '[]')$$, '42501', null, 'a stranger cannot save recipes');

set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000001", "role": "authenticated"}';
select lives_ok(
  $$select public.save_recipe(' Lasagne ', 'Klassisch',
    jsonb_build_array(pg_temp.item('Hackfleisch', 400, 'g'), pg_temp.item('Salz', null, null)))$$,
  'a member can create a recipe');
select results_eq(
  $$select r.name, i.name, ri.amount, ri.unit::text from public.recipes r
    join public.recipe_ingredients ri on ri.recipe_id = r.id
    join public.ingredients i on i.id = ri.ingredient_id order by ri.sort_order$$,
  $$values ('Lasagne', 'Hackfleisch', 400::numeric, 'g'), ('Lasagne', 'Salz', null, null)$$,
  'ingredients are stored in order');
select lives_ok(
  $$select public.save_recipe('Chili', '', jsonb_build_array(pg_temp.item('Mais', 1.5, 'can')),
    (select id from public.recipes))$$,
  'a member can update a recipe');
select results_eq(
  $$select r.name, i.name, ri.amount from public.recipes r
    join public.recipe_ingredients ri on ri.recipe_id = r.id
    join public.ingredients i on i.id = ri.ingredient_id$$,
  $$values ('Chili', 'Mais', 1.5)$$,
  'an update replaces the ingredients');
select throws_ok(
  $$select public.save_recipe('Broken', '', '[{"ingredient_id": "99999999-0000-0000-0000-000000000000"}]',
    (select id from public.recipes))$$,
  '23503', null, 'an unknown ingredient is rejected');
select results_eq(
  $$select r.name, count(ri.id) from public.recipes r
    join public.recipe_ingredients ri on ri.recipe_id = r.id group by r.name$$,
  $$values ('Chili', 1::bigint)$$,
  'a failed update changes nothing');
select throws_ok(
  $$select public.save_recipe('x', '', '[]', '99999999-0000-0000-0000-000000000000')$$,
  'P0002', null, 'updating a deleted recipe fails');

select public.save_recipe('Chili', '', '[]', (select id from public.recipes), null,
  '{"steps": [{"title": "Kochen", "text": "Alles in den Topf."}], "duration_minutes": 35, "calories": 700, "protein": 32.5}');
select results_eq(
  $$select steps -> 0 ->> 'title', duration_minutes, calories, protein from public.recipes$$,
  $$values ('Kochen', 35, 700, 32.5)$$,
  'steps, duration and nutrition are stored');
select public.save_recipe('Chili', '', '[]', (select id from public.recipes));
select results_eq(
  $$select jsonb_array_length(steps), duration_minutes from public.recipes$$,
  $$values (1, 35)$$,
  'a call without details keeps them');

insert into public.meal_plan (date, recipe_id) select '2027-01-04', id from public.recipes;
select lives_ok('update public.recipes set archived_at = now()', 'a member can archive a recipe');
select is((select count(*) from public.meal_plan), 1::bigint, 'which keeps its days in the meal plan');

select * from finish();
rollback;
