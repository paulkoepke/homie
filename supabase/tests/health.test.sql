-- Preventive checks and vaccinations: only for the own account, also within a household.
begin;
create extension if not exists pgtap with schema extensions;
select plan(18);

delete from net.http_request_queue;
delete from vault.secrets where name in ('push_url', 'push_secret');
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000001', 'one@pgtap.example'),
  ('00000000-0000-0000-0000-000000000002', 'two@pgtap.example');
-- Start empty, rolled back at the end.
delete from public.households;
insert into public.households (id, name) values
  ('a0000000-0000-0000-0000-000000000001', 'Pgtap'), ('a0000000-0000-0000-0000-000000000002', 'Other');
insert into private.household_members (user_id, household_id) values
  ('00000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001');

set local role anon;
select throws_ok('select * from public.health_profiles', '42501', null, 'anon cannot read profiles');
select throws_ok('select * from public.vaccinations', '42501', null, 'or vaccinations');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000001", "role": "authenticated"}';
select lives_ok(
  $$insert into public.health_profiles (birthday, checks_for, check_dates, vaccine_dates, vaccine_names)
    values ('1980-05-01', 'male', '{2027-03-01}', '{2027-03-01,2027-03-01,2028-01-01}', '{Tetanus,Diphtherie,FSME}')$$,
  'a member can fill in the own profile');
select lives_ok(
  $$insert into public.health_checks (check_id, last_date) values ('skin', '2026-01-01')
    on conflict (user_id, check_id) do update set last_date = excluded.last_date$$,
  'add a check');
select lives_ok(
  $$insert into public.vaccinations (date, diseases) values ('2020-01-01', '{tetanus,diphtheria}')$$,
  'a vaccination');
select lives_ok($$insert into public.vaccine_settings (disease, complete) values ('polio', true)$$, 'and a setting');
select throws_ok(
  $$insert into public.vaccinations (date, diseases) values ('2020-01-01', '{}')$$,
  '23514', null, 'a vaccination is against something');
select throws_ok(
  $$update public.health_profiles set vaccine_names = '{}'$$, '23514', null, 'every date needs a name');
insert into public.push_subscriptions (endpoint, p256dh, auth) values ('https://push.example/one', 'k', 'a');

set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000002", "role": "authenticated"}';
insert into public.push_subscriptions (endpoint, p256dh, auth) values ('https://push.example/two', 'k', 'a');
select is_empty(
  $$select user_id from public.health_profiles union all select user_id from public.health_checks
    union all select user_id from public.vaccinations union all select user_id from public.vaccine_settings$$,
  'others in the household see nothing of it');
select is_empty('delete from public.vaccinations returning id', 'and cannot delete it');
select throws_ok(
  $$insert into public.vaccinations (user_id, date, diseases)
    values ('00000000-0000-0000-0000-000000000001', '2020-01-01', '{tetanus}')$$,
  '42501', null, 'or add something for others');
reset role;

select vault.create_secret('https://app.example/api/send-push', 'push_url');
select vault.create_secret('s3cret', 'push_secret');
select private.send_health_reminders('2027-02-28');
select is_empty('select id from net.http_request_queue', 'nothing is sent on other days');
select private.send_health_reminders('2027-03-01');
select results_eq(
  $$select convert_from(body, 'utf8')::jsonb #>> '{notification,title}',
      convert_from(body, 'utf8')::jsonb #>> '{notification,body}'
    from net.http_request_queue order by 1$$,
  $$values ('Impfung fällig', 'Diphtherie, Tetanus'),
    ('Vorsorge', 'Eine Vorsorgeuntersuchung ist wieder dran.')$$,
  'one notification each, which only names vaccinations');
select is(
  (select count(*) from net.http_request_queue
   where convert_from(body, 'utf8')::jsonb #>> '{subscriptions}' like '%/one%'
     and convert_from(body, 'utf8')::jsonb #>> '{subscriptions}' not like '%/two%'),
  2::bigint, 'only on the own devices');

update private.household_members set household_id = 'a0000000-0000-0000-0000-000000000002'
where user_id = '00000000-0000-0000-0000-000000000001';
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000001", "role": "authenticated"}';
select isnt_empty('select user_id from public.health_profiles', 'the profile moves to another household');
select isnt_empty('select id from public.health_checks', 'with the checks');
select isnt_empty('select id from public.vaccinations', 'the vaccinations');
select isnt_empty('select id from public.vaccine_settings', 'and the settings');

select * from finish();
rollback;
