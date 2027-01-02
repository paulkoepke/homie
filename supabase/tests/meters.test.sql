-- Meters with their readings, and the reminder to read them.
begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

delete from net.http_request_queue;
delete from vault.secrets where name in ('push_url', 'push_secret');
insert into auth.users (id, email) values ('00000000-0000-0000-0000-000000000001', 'one@pgtap.example');
-- Start empty, rolled back at the end.
delete from public.households;
insert into public.households (id, name) values ('a0000000-0000-0000-0000-000000000001', 'Pgtap');
insert into private.household_members (user_id, household_id) values
  ('00000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001');

set local role anon;
select throws_ok('select * from public.meters', '42501', null, 'anon cannot read meters');
select throws_ok('select * from public.meter_readings', '42501', null, 'or readings');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000001", "role": "authenticated"}';
select lives_ok(
  $$insert into public.meters (name, kind, unit, remind_day) values
    ('Strom', 'electricity', 'kWh', 1), ('Gas', 'gas', 'm³', 1), ('Wasser', 'water', 'm³', null)$$,
  'a member can add meters');
select lives_ok(
  $$insert into public.meter_readings (meter_id, date, value, new_start)
    select id, '2027-01-28', 99999.5, 0 from public.meters where name = 'Strom'$$,
  'and readings, also of an exchanged meter');
select throws_ok(
  $$insert into public.meter_readings (meter_id, date, value) select id, '2027-01-01', -1 from public.meters$$,
  '23514', null, 'a reading is not negative');
select throws_ok(
  $$update public.meters set remind_day = 31$$, '23514', null, 'the reminder is on a day every month has');
select throws_ok(
  $$update public.meters set calorific_value = 11234$$, '22003', null, 'the calorific value is plausible');
insert into public.push_subscriptions (endpoint, p256dh, auth) values ('https://push.example/one', 'k', 'a');
reset role;

select vault.create_secret('https://app.example/api/send-push', 'push_url');
select vault.create_secret('s3cret', 'push_secret');
select private.send_meter_reminders('2027-02-02');
select is_empty('select id from net.http_request_queue', 'nothing is sent on other days');
select private.send_meter_reminders('2027-02-01');
select results_eq(
  $$select convert_from(body, 'utf8')::jsonb #>> '{notification,body}' from net.http_request_queue$$,
  $$values ('Gas, Strom')$$, 'one notification names all meters');
delete from net.http_request_queue;
update public.meter_readings set date = '2027-01-29';
select private.send_meter_reminders('2027-02-01');
select results_eq(
  $$select convert_from(body, 'utf8')::jsonb #>> '{notification,body}' from net.http_request_queue$$,
  $$values ('Gas')$$, 'but not those that were just read');

set local role authenticated;
select lives_ok($$delete from public.meters where name = 'Strom'$$, 'a meter can be deleted');
select is_empty('select id from public.meter_readings', 'with its readings');
select throws_ok(
  $$select private.send_meter_reminders('2027-02-01')$$, '42501', null, 'members cannot send reminders');

select * from finish();
rollback;
