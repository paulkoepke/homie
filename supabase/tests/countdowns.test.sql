-- Countdowns: access, constraints and what they are linked to.
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000001', 'member@pgtap.example'),
  ('00000000-0000-0000-0000-000000000002', 'other@pgtap.example');
-- Start empty, rolled back at the end.
delete from public.households;
insert into public.households (id, name) values
  ('a0000000-0000-0000-0000-000000000001', 'Pgtap'), ('a0000000-0000-0000-0000-000000000002', 'Other');
insert into private.household_members (user_id, household_id) values
  ('00000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000002');

set local role anon;
select throws_ok('select * from public.countdowns', '42501', null, 'anon cannot read countdowns');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000001", "role": "authenticated"}';
insert into public.appointments (id, title, date)
  values ('b0000000-0000-0000-0000-000000000001', 'Konzert', '2027-03-01');
select lives_ok(
  $$insert into public.countdowns (title, date, time) values ('Silvester', '2028-01-01', '00:00')$$,
  'a member can count down to a time');
select lives_ok(
  $$insert into public.countdowns (title, date, counts_up) values ('Kennengelernt', '2020-05-01', true)$$,
  'and up from a day');
select lives_ok(
  $$insert into public.countdowns (appointment_id) values ('b0000000-0000-0000-0000-000000000001')$$,
  'and down to an appointment');
select throws_ok(
  $$insert into public.countdowns (title) values ('x')$$, '23514', null, 'something has to be counted to');
select throws_ok(
  $$insert into public.countdowns (title, date) values (' ', '2027-01-01')$$, '23514', null,
  'a day of its own needs a name');
select throws_ok(
  $$insert into public.countdowns (title, date, appointment_id)
    values ('x', '2027-01-01', 'b0000000-0000-0000-0000-000000000001')$$,
  '23514', null, 'it is either a day or an appointment');
select throws_ok(
  $$insert into public.countdowns (appointment_id, counts_up)
    values ('b0000000-0000-0000-0000-000000000001', true)$$,
  '23514', null, 'appointments are only counted down to');

set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000002", "role": "authenticated"}';
select is_empty('select id from public.countdowns', 'other households do not see them');
select throws_ok(
  $$insert into public.countdowns (appointment_id) values ('b0000000-0000-0000-0000-000000000001')$$,
  '23503', null, 'or link the appointments of others');

set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000001", "role": "authenticated"}';
delete from public.appointments;
select is_empty(
  'select id from public.countdowns where appointment_id is not null', 'it goes with its appointment');
select results_eq('select count(*) from public.countdowns', 'values (2::bigint)', 'the others stay');

select * from finish();
rollback;
