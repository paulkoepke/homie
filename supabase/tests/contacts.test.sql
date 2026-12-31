-- Contacts: access and constraints.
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
insert into public.contacts (last_name) values ('Tierarzt Müller');

set local role anon;
select throws_ok('select * from public.contacts', '42501', null, 'anon cannot read contacts');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000002", "role": "authenticated"}';
select is_empty('select * from public.contacts', 'a stranger sees no contacts');
select throws_ok($$insert into public.contacts (last_name) values ('x')$$, '42501', null, 'a stranger cannot add a contact');

set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000001", "role": "authenticated"}';
select lives_ok($$insert into public.contacts (last_name) values ('Hausverwaltung')$$, 'a member can add a contact');
select isnt_empty($$update public.contacts set phone = '1' returning id$$, 'a member can change it');
select throws_ok($$insert into public.contacts (last_name) values (' ')$$, '23514', null, 'one of the names is needed');
select throws_ok('update public.contacts set birthday_remind_before = 0', '23514', null, 'reminders need a birthday');
select isnt_empty('delete from public.contacts returning id', 'a member can delete it');

select * from finish();
rollback;
