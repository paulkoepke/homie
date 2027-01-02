-- Accounts that are assigned to a household become one of its people.
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

-- Start empty, rolled back at the end.
delete from public.households;
delete from private.admins;
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'admin@pgtap.example', '{"name": "Ada", "last_name": "Lovelace"}'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@pgtap.example', '{}'),
  ('00000000-0000-0000-0000-00000000000c', 'c@pgtap.example', '{"name": "Cleo"}');
insert into private.admins (user_id) values ('00000000-0000-0000-0000-00000000000a');
insert into public.households (id, name) values
  ('a0000000-0000-0000-0000-000000000001', 'One'), ('a0000000-0000-0000-0000-000000000002', 'Two');
insert into public.people (household_id, name, color) values
  ('a0000000-0000-0000-0000-000000000001', ' cleo', 'green');

create temp view linked as
  select h.name as household, p.name, p.color::text, right(p.user_id::text, 1) as account
  from public.people p join public.households h on h.id = p.household_id;

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select lives_ok(
  $$select public.admin_assign_user(('00000000-0000-0000-0000-00000000000' || id)::uuid,
    'a0000000-0000-0000-0000-000000000001') from unnest(array['a', 'b', 'c']) as id$$,
  'an admin can assign accounts');
reset role;
select results_eq('select * from linked order by account',
  $$values ('One', 'Ada', 'blue', 'a'), ('One', 'bob', 'orange', 'b'), ('One', ' cleo', 'green', 'c')$$,
  'they become people with their own color, or are linked to the known one');

set local role authenticated;
select public.admin_assign_user('00000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000001');
reset role;
select results_eq('select count(*) from linked', $$values (3::bigint)$$, 'assigning again changes nothing');

set local role authenticated;
select public.admin_assign_user('00000000-0000-0000-0000-00000000000c', 'a0000000-0000-0000-0000-000000000002');
reset role;
select results_eq($$select * from linked where lower(trim(name)) = 'cleo' order by household$$,
  $$values ('One', ' cleo', 'green', null), ('Two', 'Cleo', 'blue', 'c')$$,
  'after moving, the old person stays without the account');

set local role authenticated;
select public.admin_assign_user('00000000-0000-0000-0000-00000000000c', 'a0000000-0000-0000-0000-000000000001');
reset role;
select results_eq($$select household, account from linked where lower(trim(name)) = 'cleo' order by household$$,
  $$values ('One', 'c'), ('Two', null)$$, 'and is linked again after coming back');

select lives_ok($$delete from auth.users where email = 'bob@pgtap.example'$$, 'an account can be deleted');
select results_eq($$select account from linked where name = 'bob'$$, $$values (null::text)$$, 'the person stays');

select * from finish();
rollback;
