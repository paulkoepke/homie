-- Admins, locking, and pictures that belong to the household.
begin;
create extension if not exists pgtap with schema extensions;
select plan(41);

delete from public.households;
delete from private.admins;
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'admin@pgtap.example', '{"name": "Ada", "last_name": "Lovelace"}'),
  ('00000000-0000-0000-0000-00000000000b', 'b@pgtap.example', '{}'),
  ('00000000-0000-0000-0000-00000000000c', 'c@pgtap.example', '{}');
insert into public.households (id, name) values
  ('a0000000-0000-0000-0000-00000000000a', 'A'), ('a0000000-0000-0000-0000-00000000000b', 'B');
insert into private.household_members (user_id, household_id) values
  ('00000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-00000000000b', 'a0000000-0000-0000-0000-00000000000b');
insert into private.admins (user_id) values ('00000000-0000-0000-0000-00000000000a');
insert into private.old_images (name, household_id) values ('old.jpg', 'a0000000-0000-0000-0000-00000000000b');
insert into storage.objects (bucket_id, name, owner_id) values
  ('recipe-images', 'old.jpg', '00000000-0000-0000-0000-00000000000c');

create function pg_temp.sign_in(p_user text) returns void language sql as $$
  select set_config('request.jwt.claims',
    format('{"sub": "00000000-0000-0000-0000-00000000000%s", "role": "authenticated"}', p_user), true)
$$;

set local role anon;
select throws_ok('select * from public.my_access()', '42501', null, 'anon cannot ask for access');
select throws_ok('select * from public.admin_users()', '42501', null, 'anon is no admin');

set local role authenticated;
select pg_temp.sign_in('b');
select results_eq('select status, is_admin from public.my_access()', $$values ('ok', false)$$, 'members have access');
select throws_ok('select * from private.admins', '42501', null, 'members cannot read the admins');
select throws_ok(
  $$insert into private.admins values ('00000000-0000-0000-0000-00000000000b')$$, '42501', null,
  'members cannot make themselves admins');
select throws_ok('select * from public.admin_users()', '42501', 'Only for admins', 'members cannot list users');
select throws_ok('select * from public.admin_households()', '42501', 'Only for admins', 'or households');
select throws_ok($$select public.admin_save_household('x', false)$$, '42501', 'Only for admins', 'or add any');
select throws_ok(
  $$select public.admin_delete_household('a0000000-0000-0000-0000-00000000000b', 'B')$$,
  '42501', 'Only for admins', 'or delete any');
select throws_ok(
  $$select public.admin_assign_user('00000000-0000-0000-0000-00000000000b', 'a0000000-0000-0000-0000-00000000000a')$$,
  '42501', 'Only for admins', 'or move anyone');

-- Pictures
select lives_ok(
  $$insert into storage.objects (bucket_id, name, owner_id) values
    ('recipe-images', 'a0000000-0000-0000-0000-00000000000b/new.jpg', '00000000-0000-0000-0000-00000000000b')$$,
  'members can upload to their household');
select throws_ok(
  $$insert into storage.objects (bucket_id, name, owner_id) values
    ('recipe-images', 'a0000000-0000-0000-0000-00000000000a/x.jpg', '00000000-0000-0000-0000-00000000000b')$$,
  '42501', null, 'but not to another');
select results_eq(
  'select name from storage.objects order by 1',
  $$values ('a0000000-0000-0000-0000-00000000000b/new.jpg'), ('old.jpg')$$,
  'members see all pictures of the household, whoever uploaded them');

-- Devices
insert into public.push_subscriptions (endpoint, p256dh, auth) values ('https://push.example/b', 'k', 'a');
insert into public.recipes (name) values ('Pasta');

select pg_temp.sign_in('a');
select results_eq('select status, is_admin from public.my_access()', $$values ('ok', true)$$, 'admins are told so');
select is_empty('select * from public.recipes', 'admins do not see the data of others');
select is_empty('select * from storage.objects', 'or their pictures');
select results_eq(
  $$select email, name, last_name, locked, is_admin from public.admin_users() where email like '%@pgtap.example'$$,
  $$values ('admin@pgtap.example', 'Ada', 'Lovelace', false, true), ('b@pgtap.example', '', '', false, false),
    ('c@pgtap.example', '', '', false, false)$$, 'admins see the users');
select throws_ok(
  $$select public.admin_save_household('A', true, 'a0000000-0000-0000-0000-00000000000a')$$,
  'P0001', null, 'the household of an admin cannot be locked');
select throws_ok(
  $$select public.admin_delete_household('a0000000-0000-0000-0000-00000000000b', 'B')$$,
  'P0001', null, 'a household has to be locked before it is deleted');

select lives_ok(
  $$select public.admin_save_household('B2', true, 'a0000000-0000-0000-0000-00000000000b')$$,
  'admins can rename and lock');
select results_eq(
  'select name, locked from public.admin_households()', $$values ('A', false), ('B2', true)$$, 'which shows');
reset role;
select is_empty('select * from public.push_subscriptions', 'locking ends the notifications');
set local role authenticated;
select pg_temp.sign_in('b');
select results_eq('select household_id, status from public.my_access()', $$values (null::uuid, 'locked')$$, 'members are locked out');
select is_empty('select * from public.recipes', 'and see nothing');
select throws_ok($$insert into public.recipes (name) values ('x')$$, null, null, 'and add nothing');

select pg_temp.sign_in('a');
select public.admin_save_household('B2', false, 'a0000000-0000-0000-0000-00000000000b');
reset role;
update auth.users set banned_until = now() + interval '1 day' where email = 'b@pgtap.example';
set local role authenticated;
select pg_temp.sign_in('b');
select results_eq('select status from public.my_access()', $$values ('locked')$$, 'a locked user is out at once');
select is_empty('select * from public.recipes', 'whatever the token says');
reset role;
update auth.users set banned_until = null where email = 'b@pgtap.example';
set local role authenticated;
select isnt_empty('select * from public.recipes', 'everything is back after unlocking');

select pg_temp.sign_in('c');
select results_eq('select status from public.my_access()', $$values ('none')$$, 'an account alone gives no access');
select pg_temp.sign_in('a');
select public.admin_assign_user('00000000-0000-0000-0000-00000000000c', 'a0000000-0000-0000-0000-00000000000b');
select pg_temp.sign_in('c');
select isnt_empty('select * from public.recipes', 'assigned users see the household');
select pg_temp.sign_in('a');
select public.admin_assign_user('00000000-0000-0000-0000-00000000000c');
select pg_temp.sign_in('c');
select is_empty('select * from public.recipes', 'until they are taken out');

select pg_temp.sign_in('a');
select public.admin_save_household('B2', true, 'a0000000-0000-0000-0000-00000000000b');
select throws_ok(
  $$select public.admin_delete_household('a0000000-0000-0000-0000-00000000000b', 'B')$$,
  'P0001', null, 'the name has to be right');
select results_eq(
  $$select * from public.admin_delete_household('a0000000-0000-0000-0000-00000000000b', 'B2') order by 1$$,
  $$values ('a0000000-0000-0000-0000-00000000000b/new.jpg'), ('old.jpg')$$,
  'deleting returns the pictures');
reset role;
select is_empty($$select * from public.recipes where name = 'Pasta'$$, 'and removes the data');
select isnt_empty($$select * from auth.users where email = 'b@pgtap.example'$$, 'but not the accounts');

-- Online
set local role anon;
select throws_ok('select public.report_online()', '42501', null, 'anon cannot report');
set local role authenticated;
select pg_temp.sign_in('b');
select throws_ok('select * from private.last_seen', '42501', null, 'members cannot read who was online');
select lives_ok('select public.report_online()', 'but report themselves');
select lives_ok('select public.report_online()', 'again and again');
select pg_temp.sign_in('a');
select results_eq(
  $$select email, online, last_seen_at = now() from public.admin_users() where email like '%@pgtap.example'$$,
  $$values ('admin@pgtap.example', false, null::boolean), ('b@pgtap.example', true, true),
    ('c@pgtap.example', false, null)$$, 'admins see who is online');
reset role;
update private.last_seen set seen_at = now() - interval '3 minutes';
set local role authenticated;
select results_eq(
  $$select online, last_seen_at = now() - interval '3 minutes' from public.admin_users()
    where email = 'b@pgtap.example'$$,
  $$values (false, true)$$, 'and when the others last were');
reset role;

select * from finish();
rollback;
