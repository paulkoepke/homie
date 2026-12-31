-- The home and its costs: access and constraints.
begin;
create extension if not exists pgtap with schema extensions;
select plan(20);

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
insert into public.home_cost_types (home_id, name) select id, 'Miete' from public.homes;
insert into public.home_costs (type_id, date, amount)
  select id, '2027-01-01', 800 from public.home_cost_types;

select results_eq('select count(*)::int from public.homes', 'values (1)', 'there is one home');

set local role anon;
select throws_ok('select * from public.homes', '42501', null, 'anon cannot read homes');
select throws_ok('select * from public.home_cost_types', '42501', null, 'anon cannot read kinds of costs');
select throws_ok('select * from public.home_costs', '42501', null, 'anon cannot read costs');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000002", "role": "authenticated"}';
select is_empty('select * from public.homes', 'a stranger sees no homes');
select is_empty('select * from public.home_cost_types', 'a stranger sees no kinds of costs');
select is_empty('select * from public.home_costs', 'a stranger sees no costs');
select is_empty($$update public.homes set city = 'x' returning id$$, 'a stranger cannot change the address');
select throws_ok(
  $$insert into public.home_costs (type_id, date, amount) values (gen_random_uuid(), '2027-01-01', 1)$$,
  '42501', null, 'a stranger cannot add a cost');

set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000001", "role": "authenticated"}';
select isnt_empty($$update public.homes set city = 'x' returning id$$, 'a member can change the address');
select isnt_empty($$update public.homes set residents = 3 returning id$$, 'a member can change the residents');
select throws_ok('update public.homes set residents = 0', '23514', null, 'someone lives there');
select lives_ok(
  $$insert into public.home_cost_types (home_id, name) select id, 'Strom' from public.homes$$,
  'a member can add a kind of cost');
select isnt_empty(
  $$update public.home_cost_types set name = 'Ökostrom', in_total = false where name = 'Strom' returning id$$,
  'a member can change a kind of cost');
select lives_ok($$delete from public.home_cost_types where name = 'Ökostrom'$$, 'and delete it');
select throws_ok('delete from public.homes', '42501', null, 'the home cannot be deleted');
select lives_ok(
  $$insert into public.home_costs (type_id, date, amount) select id, '2027-02-01', 820.5 from public.home_cost_types$$,
  'a member can add a cost');
select throws_ok(
  $$insert into public.home_costs (type_id, date, amount) select id, '2027-02-01', -1 from public.home_cost_types$$,
  '23514', null, 'costs cannot be negative');
select throws_ok('update public.home_costs set amount = 1', '42501', null, 'the history cannot be rewritten');
select isnt_empty('delete from public.home_costs returning id', 'a member can delete costs');

select * from finish();
rollback;
