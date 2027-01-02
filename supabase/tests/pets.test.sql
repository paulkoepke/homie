-- Pets and their weights: access and constraints.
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
insert into public.pets (name) values ('Bello');
insert into public.pet_weights (pet_id, date, kilograms) select id, '2027-01-04', 4.2 from public.pets;

set local role anon;
select throws_ok('select * from public.pets', '42501', null, 'anon cannot read pets');
select throws_ok('select * from public.pet_weights', '42501', null, 'anon cannot read weights');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000002", "role": "authenticated"}';
select is_empty('select * from public.pets', 'a stranger sees no pets');
select is_empty('select * from public.pet_weights', 'a stranger sees no weights');
select throws_ok($$insert into public.pets (name) values ('x')$$, '42501', null, 'a stranger cannot add a pet');
select is_empty($$update public.pets set birthday = '2020-01-01' returning id$$, 'a stranger cannot change the birthday');

set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000001", "role": "authenticated"}';
select isnt_empty($$update public.pets set birthday = '2020-01-01' returning id$$, 'a member can change the birthday');
select lives_ok($$insert into public.pets (name) values ('Mia')$$, 'a member can add a pet');
select throws_ok($$update public.pets set chip_number = '123'$$, '23514', null, 'chip numbers have 15 digits');
insert into public.contacts (id, last_name) values ('b0000000-0000-0000-0000-000000000001', 'Tierarztpraxis');
select isnt_empty(
  $$update public.pets set chip_number = '276098102345678', vet_id = 'b0000000-0000-0000-0000-000000000001'
    where name = 'Bello' returning id$$,
  'a member can set the chip number and the vet');
select lives_ok($$delete from public.contacts where last_name = 'Tierarztpraxis'$$, 'the contact of the vet can be deleted');
select isnt_empty($$select 1 from public.pets where name = 'Bello' and vet_id is null$$, 'the pet stays without the vet');
select isnt_empty($$delete from public.pets where name = 'Mia' returning id$$, 'a member can delete a pet');
select lives_ok(
  $$insert into public.pet_weights (pet_id, date, kilograms) select id, '2027-02-04', 4.35 from public.pets$$,
  'a member can add a weight');
select throws_ok(
  $$insert into public.pet_weights (pet_id, date, kilograms) select id, '2027-02-04', 0 from public.pets$$,
  '23514', null, 'weights are positive');
select isnt_empty('delete from public.pet_weights returning id', 'a member can delete weights');

select * from finish();
rollback;
