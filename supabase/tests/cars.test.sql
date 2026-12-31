-- Cars: access and constraints.
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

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
insert into public.cars (name) values ('VW Golf');

set local role anon;
select throws_ok('select * from public.cars', '42501', null, 'anon cannot read cars');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000002", "role": "authenticated"}';
select is_empty('select * from public.cars', 'a stranger sees no cars');
select throws_ok($$insert into public.cars (name) values ('x')$$, '42501', null, 'a stranger cannot add a car');

set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000001", "role": "authenticated"}';
select lives_ok($$insert into public.cars (name) values ('Fiat 500')$$, 'a member can add a car');
select isnt_empty($$update public.cars set vin = 'X' returning id$$, 'a member can change it');
select throws_ok($$insert into public.cars (name) values (' ')$$, '23514', null, 'names cannot be blank');
select throws_ok('update public.cars set mileage = -1', '23514', null, 'the mileage cannot be negative');
select isnt_empty('delete from public.cars returning id', 'a member can delete it');

select * from finish();
rollback;
