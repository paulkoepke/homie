-- Shared expenses: access and constraints.
begin;
create extension if not exists pgtap with schema extensions;
select plan(15);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000001', 'member@pgtap.example'),
  ('00000000-0000-0000-0000-000000000002', 'stranger@pgtap.example');
-- Start empty, rolled back at the end.
delete from public.households;
insert into public.households (id, name) values ('a0000000-0000-0000-0000-000000000001', 'Pgtap');
insert into private.household_members (user_id, household_id)
  values ('00000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001');

set local role anon;
select throws_ok('select * from public.expense_lists', '42501', null, 'anon cannot read lists');
select throws_ok('select * from public.expense_members', '42501', null, 'anon cannot read members');
select throws_ok('select * from public.expenses', '42501', null, 'anon cannot read expenses');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000001", "role": "authenticated"}';
select lives_ok(
  $$insert into public.expense_lists (id, name) values
    ('b0000000-0000-0000-0000-000000000001', 'Urlaub'),
    ('b0000000-0000-0000-0000-000000000002', 'Alltag')$$, 'a member can add lists');
select lives_ok(
  $$insert into public.expense_members (id, list_id, name) values
    ('c0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', 'Anna'),
    ('c0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000001', 'Ben'),
    ('c0000000-0000-0000-0000-000000000003', 'b0000000-0000-0000-0000-000000000002', 'Cem')$$,
  'with people');
select lives_ok(
  $$insert into public.expenses (list_id, member_id, to_member_id, title, amount, date) values
    ('b0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', null, 'Kaffee', 5, '2027-01-01'),
    ('b0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000002',
      'c0000000-0000-0000-0000-000000000001', '', 2.5, '2027-01-02')$$,
  'an expense and a payment without a title');
select throws_ok(
  $$insert into public.expenses (list_id, member_id, amount, date) values
    ('b0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 5, '2027-01-01')$$,
  '23514', null, 'an expense needs a title');
select throws_ok(
  'update public.expenses set amount = 0', '23514', null, 'the amount has to be positive');
select throws_ok(
  'update public.expenses set to_member_id = member_id', '23514', null, 'nobody pays themselves');
select throws_ok(
  $$insert into public.expenses (list_id, member_id, title, amount, date) values
    ('b0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000003', 'x', 5, '2027-01-01')$$,
  '23503', null, 'the person has to be in the same list');
select throws_ok(
  $$delete from public.expense_members where name = 'Anna'$$,
  '23503', null, 'a person with expenses cannot be deleted');

set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000002", "role": "authenticated"}';
select is_empty('select * from public.expenses', 'a stranger sees no expenses');
select throws_ok(
  $$insert into public.expense_lists (name) values ('x')$$,
  '42501', null, 'a stranger cannot add a list');

set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000001", "role": "authenticated"}';
select isnt_empty(
  $$delete from public.expense_lists where name = 'Urlaub' returning id$$, 'a member can delete a list');
select is_empty('select id from public.expenses', 'together with its expenses');

select * from finish();
rollback;
