-- Subscriptions: access and constraints.
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000001', 'member@pgtap.example'),
  ('00000000-0000-0000-0000-000000000002', 'stranger@pgtap.example');
-- Start empty, rolled back at the end.
delete from public.households;
insert into public.households (id, name) values ('a0000000-0000-0000-0000-000000000001', 'Pgtap');
insert into private.household_members (user_id, household_id)
  values ('00000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001');

set local role anon;
select throws_ok('select * from public.subscriptions', '42501', null, 'anon cannot read subscriptions');
select throws_ok('select * from public.subscription_prices', '42501', null, 'anon cannot read prices');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000001", "role": "authenticated"}';
select lives_ok(
  $$insert into public.subscriptions (id, name, start_date)
    values ('b0000000-0000-0000-0000-000000000001', 'Musik', '2027-01-15')$$,
  'a member can add a subscription');
select lives_ok(
  $$insert into public.subscription_prices (subscription_id, date, amount) values
    ('b0000000-0000-0000-0000-000000000001', '2027-01-15', 0),
    ('b0000000-0000-0000-0000-000000000001', '2027-02-15', 10.99)$$,
  'with prices, also a free start');
select throws_ok(
  'update public.subscription_prices set amount = -1', '23514', null, 'prices cannot be negative');
select throws_ok(
  $$update public.subscriptions set end_date = '2027-01-14'$$, '23514', null, 'it cannot end before it starts');
select throws_ok(
  'update public.subscriptions set renewal_months = 0', '23514', null, 'it renews for at least a month');

set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000002", "role": "authenticated"}';
select is_empty('select id from public.subscriptions', 'a stranger sees no subscriptions');
select throws_ok(
  $$insert into public.subscriptions (name, start_date) values ('x', '2027-01-01')$$,
  '42501', null, 'a stranger cannot add one');

set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000001", "role": "authenticated"}';
select isnt_empty('delete from public.subscriptions returning id', 'a member can delete one');
select is_empty('select id from public.subscription_prices', 'together with its prices');

select * from finish();
rollback;
