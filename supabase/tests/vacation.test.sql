-- Vacations: access and constraints.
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

set local role anon;
select throws_ok('select * from public.people', '42501', null, 'anon cannot read people');
select throws_ok('select * from public.vacation_allowances', '42501', null, 'anon cannot read allowances');
select throws_ok('select * from public.vacations', '42501', null, 'anon cannot read vacations');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000001", "role": "authenticated"}';
select lives_ok(
  $$insert into public.people (id, name, color)
    values ('b0000000-0000-0000-0000-000000000001', 'Anna', 'blue')$$, 'a member can add a person');
select lives_ok(
  $$insert into public.vacation_allowances (person_id, year, days, carried_over)
    values ('b0000000-0000-0000-0000-000000000001', 2027, 27.5, 2)
    on conflict (person_id, year) do update
    set person_id = excluded.person_id, year = excluded.year, days = excluded.days$$,
  'a member can save the days of a year');
select throws_ok(
  $$insert into public.vacation_allowances (person_id, year, days)
    values ('b0000000-0000-0000-0000-000000000001', 2028, -1)$$,
  '23514', null, 'the days cannot be negative');
select lives_ok(
  $$insert into public.vacations (id, person_id, start_date, end_date, half_end)
    values ('c0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001',
      '2027-12-20', '2027-12-24', true)$$, 'a member can add a vacation');
select throws_ok(
  $$update public.vacations set end_date = '2027-12-19'$$,
  '23514', null, 'a vacation cannot end before it starts');
select throws_ok(
  $$update public.vacations set end_date = '2029-12-19'$$,
  '23514', null, 'or last for years');
select throws_ok(
  $$update public.vacations set end_date = start_date$$,
  '23514', null, 'a single day has no second half day');
select isnt_empty(
  $$update public.homes set state = 'BE' returning id$$, 'a member can set the state');

set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000002", "role": "authenticated"}';
select is_empty('select * from public.vacations', 'a stranger sees no vacations');
select is_empty('delete from public.people returning id', 'a stranger cannot delete a person');
select throws_ok(
  $$insert into public.people (name, color) values ('x', 'red')$$,
  '42501', null, 'a stranger cannot add a person');

set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000001", "role": "authenticated"}';
select isnt_empty('delete from public.people returning id', 'a member can delete a person');
select is_empty('select id from public.vacations', 'together with the vacations');

select * from finish();
rollback;
