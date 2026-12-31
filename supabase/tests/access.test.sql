-- Who may read and write what.
begin;
create extension if not exists pgtap with schema extensions;
select plan(23);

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

insert into public.recipes (id, name)
values ('10000000-0000-0000-0000-000000000001', 'Test recipe');

select is(
  (select count(*) from pg_class c
   where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and not c.relrowsecurity),
  0::bigint, 'every public table has row level security');

-- Not signed in
set local role anon;
select throws_ok('select * from public.categories', '42501', null, 'anon cannot read categories');
select throws_ok('select * from public.ingredients', '42501', null, 'anon cannot read ingredients');
select throws_ok('select * from public.recipes', '42501', null, 'anon cannot read recipes');
select throws_ok('select * from public.recipe_ingredients', '42501', null, 'anon cannot read recipe ingredients');
select throws_ok('select * from public.meal_plan', '42501', null, 'anon cannot read the meal plan');
select throws_ok('select * from public.list_items', '42501', null, 'anon cannot read list items');
select throws_ok('select * from private.household_members', '42501', null, 'anon cannot read the member list');

-- Signed in, but not a household member
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000002", "role": "authenticated"}';
select is_empty('select * from public.categories', 'a stranger sees no categories');
select is_empty('select * from public.recipes', 'a stranger sees no recipes');
select throws_ok($$insert into public.recipes (name) values ('x')$$, '42501', null, 'a stranger cannot insert');
select is_empty($$update public.recipes set name = 'x' returning id$$, 'a stranger cannot update');
select is_empty($$delete from public.recipes returning id$$, 'a stranger cannot delete');
select throws_ok('select * from private.household_members', '42501', null, 'a signed-in user cannot read the member list');

-- Only the user id counts
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000002", "role": "authenticated", "email": "member@pgtap.example"}';
select is_empty('select * from public.recipes', 'the email claim gives no access');

-- Household member
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000001", "role": "authenticated"}';
select isnt_empty('select * from public.categories', 'a member sees categories');
select isnt_empty('select * from public.recipes', 'a member sees recipes');
select lives_ok($$insert into public.recipes (name) values ('Lasagne')$$, 'a member can insert');
select isnt_empty($$update public.categories set sort_order = 5 where name = 'Tiefkühl' returning id$$, 'a member can reorder categories');
select throws_ok('update public.categories set is_fallback = false', '42501', null, 'the fallback flag cannot be changed');
select is_empty('delete from public.categories where is_fallback returning id', 'the fallback category cannot be deleted');
select isnt_empty('delete from public.recipes returning id', 'a member can delete');

-- Removing the member revokes access at once
reset role;
delete from private.household_members;
set local role authenticated;
select is_empty('select * from public.categories', 'a removed member loses access');

select * from finish();
rollback;
