-- Appointments: access and constraints.
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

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
insert into public.appointments (title, date) values ('Zahnarzt', '2027-01-04');

set local role anon;
select throws_ok('select * from public.appointments', '42501', null, 'anon cannot read appointments');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000002", "role": "authenticated"}';
select is_empty('select * from public.appointments', 'a stranger sees no appointments');
select throws_ok(
  $$insert into public.appointments (title, date) values ('x', '2027-01-04')$$,
  '42501', null, 'a stranger cannot add an appointment');

set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000001", "role": "authenticated"}';
select lives_ok(
  $$insert into public.appointments (title, date, time) values ('Kino', '2027-01-05', '20:15')$$,
  'a member can add an appointment');
select isnt_empty($$update public.appointments set time = null returning id$$, 'a member can change it');
select throws_ok(
  $$insert into public.appointments (title, date) values (' ', '2027-01-04')$$,
  '23514', null, 'titles cannot be blank');
select throws_ok(
  $$insert into public.appointments (title) values ('Ohne Datum')$$,
  '23502', null, 'the date is required');
select lives_ok(
  $$insert into public.appointments (title, date, repeat_unit) values ('Chor', '2027-01-04', 'week')$$,
  'appointments can repeat');
select throws_ok(
  $$insert into public.appointments (title, date, repeat_unit) values ('x', '2027-01-04', 'day')$$,
  '23514', null, 'but not every day');
insert into public.people (id, name, color)
  values ('b0000000-0000-0000-0000-000000000001', 'Anna', 'blue');
select isnt_empty(
  $$update public.appointments set person_id = 'b0000000-0000-0000-0000-000000000001'
    where title = 'Kino' returning id$$, 'an appointment can belong to a person');
select throws_ok(
  $$update public.appointments set person_id = gen_random_uuid()$$, '23503', null, 'but only to a known one');
delete from public.people;
select results_eq(
  $$select person_id from public.appointments where title = 'Kino'$$, 'values (null::uuid)',
  'it stays when the person is deleted');
insert into public.cars (id, name) values ('c0000000-0000-0000-0000-000000000001', 'VW Golf');
select isnt_empty(
  $$update public.appointments set car_id = 'c0000000-0000-0000-0000-000000000001'
    where title = 'Kino' returning id$$, 'an appointment can belong to a car');
select throws_ok(
  $$update public.appointments set car_id = gen_random_uuid()$$, '23503', null, 'but only to a known one');
delete from public.cars;
select results_eq(
  $$select car_id from public.appointments where title = 'Kino'$$, 'values (null::uuid)',
  'it stays when the car is deleted');
select isnt_empty('delete from public.appointments returning id', 'a member can delete it');

select * from finish();
rollback;
