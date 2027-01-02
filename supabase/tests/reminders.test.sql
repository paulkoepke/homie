-- Push subscriptions and due reminders.
begin;
create extension if not exists pgtap with schema extensions;
select plan(36);

-- Rolled back at the end, so nothing here is ever sent.
delete from net.http_request_queue;
delete from vault.secrets where name in ('push_url', 'push_secret');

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

set local role anon;
select throws_ok('select * from public.push_subscriptions', '42501', null, 'anon cannot read subscriptions');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000002", "role": "authenticated"}';
select throws_ok(
  $$insert into public.push_subscriptions values ('https://push.example/x', 'k', 'a')$$,
  '42501', null, 'a stranger cannot subscribe');

set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000001", "role": "authenticated"}';
select lives_ok(
  $$insert into public.push_subscriptions values ('https://push.example/1', 'k', 'a'), ('https://push.example/2', 'k', 'a')$$,
  'a member can subscribe');
select throws_ok(
  $$insert into public.push_subscriptions values ('http://push.example/x', 'k', 'a')$$,
  '23514', null, 'endpoints are encrypted');
select throws_ok('select private.send_due_reminders()', '42501', null, 'members cannot send reminders');
reset role;

create function pg_temp.berlin() returns timestamp language sql as $$ select now() at time zone 'Europe/Berlin' $$;
-- Rounded up, so that the reminder is never still ahead.
create function pg_temp.minutes_to_nine() returns int language sql as $$
  select ceil(extract(epoch from time '09:00' - pg_temp.berlin()::time) / 60)::int
$$;
create function pg_temp.queued() returns setof text language sql as $$
  select convert_from(body, 'utf8')::jsonb #>> '{notification,title}' from net.http_request_queue order by 1
$$;
insert into public.appointments (title, date, time, remind_before)
select title, at::date, at::time, remind_before from (values
  ('due', pg_temp.berlin() + interval '15 minutes', 15),
  ('due day before', pg_temp.berlin() + interval '1 day', 1440),
  ('not yet', pg_temp.berlin() + interval '3 hours', 60),
  ('too late', pg_temp.berlin() - interval '2 hours', 15),
  ('none', pg_temp.berlin(), null)
) as v (title, at, remind_before);

select private.send_due_reminders();
select is_empty('select pg_temp.queued()', 'nothing is sent without address and secret');
select vault.create_secret('https://app.example/api/send-push', 'push_url');
select vault.create_secret('s3cret', 'push_secret');

select private.send_due_reminders();
select results_eq('select pg_temp.queued()', $$values ('due'), ('due day before')$$, 'due reminders are sent');
select is(
  (select headers ->> 'Authorization' from net.http_request_queue limit 1), 'Bearer s3cret', 'with the secret');
select is(
  (select jsonb_array_length(convert_from(body, 'utf8')::jsonb -> 'subscriptions') from net.http_request_queue limit 1),
  2, 'to all devices');
select alike(
  (select convert_from(body, 'utf8')::jsonb #>> '{notification,body}' from net.http_request_queue
   where convert_from(body, 'utf8')::jsonb #>> '{notification,title}' = 'due day before'),
  'Morgen, __:__ Uhr', 'the text names the day and time');

select ok(
  (select bool_and(convert_from(body, 'utf8')::jsonb -> 'ttl' = '3600') from net.http_request_queue),
  'appointments are only worth it for an hour');

select private.send_due_reminders();
select is((select count(*) from net.http_request_queue), 2::bigint, 'only once');
update public.appointments set remind_before = 180 where title = 'not yet';
update public.appointments set remind_before = 16 where title = 'due';
select private.send_due_reminders();
select is((select count(*) from net.http_request_queue), 4::bigint, 'again after it was moved');

delete from net.http_request_queue;
delete from public.appointments;
insert into public.appointments (title, date, remind_before)
values ('all day', pg_temp.berlin()::date, pg_temp.minutes_to_nine() + 1440);
update public.appointments set date = date + 1;
select private.send_due_reminders();
select results_eq('select pg_temp.queued()', $$values ('all day')$$, 'without a time, 9:00 counts');

-- Series: a day before at 9:00, only on the days they come back.
delete from net.http_request_queue;
delete from public.appointments;
insert into public.appointments (title, date, repeat_unit, remind_before)
select title, date, repeat_unit::public.repeat_unit, pg_temp.minutes_to_nine() + 1440
from (select pg_temp.berlin()::date + 1 as next) as n
cross join lateral (values
  ('weekly', next - 21, 'week'),
  ('other weekday', next - 20, 'week'),
  -- A year has every day of the month but February 29.
  ('monthly', (next - interval '1 year')::date, 'month'),
  ('yearly', (next - interval '4 years')::date, 'year'),
  ('other month', (next - interval '4 years 1 month')::date, 'year'),
  ('starts later', next + 7, 'week'),
  ('once', next - 7, null)
) as v (title, date, repeat_unit);
select private.send_due_reminders();
select results_eq(
  'select pg_temp.queued()', $$values ('monthly'), ('weekly'), ('yearly')$$, 'series are sent when they come back');
select private.send_due_reminders();
select is((select count(*) from net.http_request_queue), 3::bigint, 'only once for each date');
delete from public.appointments;

-- Birthdays: a day before at 9:00, whatever time it is now.
delete from net.http_request_queue;
insert into public.contacts (first_name, last_name, birthday, birth_year_known, birthday_remind_before)
select first_name, last_name, (pg_temp.berlin()::date + days - make_interval(years => 4))::date, known,
  pg_temp.minutes_to_nine() + 1440
from (values ('Anna', 'Schmidt', 1, true), ('Ben', '', 1, false), ('Later', '', 9, true)) as v (first_name, last_name, days, known);
insert into public.contacts (first_name, birthday) values ('No reminder', pg_temp.berlin()::date);
select private.send_due_reminders();
select results_eq(
  'select pg_temp.queued()', $$values ('Anna Schmidt hat Geburtstag'), ('Ben hat Geburtstag')$$,
  'birthdays are sent every year');
select results_eq(
  $$select convert_from(body, 'utf8')::jsonb #>> '{notification,body}' from net.http_request_queue order by 1$$,
  $$values ('Morgen'), ('Morgen, wird 4')$$, 'with the age, if it is known');
select is(
  (select count(*) from net.http_request_queue q join public.contacts c
   on convert_from(q.body, 'utf8')::jsonb #>> '{notification,url}' = '/contacts/' || c.id), 2::bigint, 'and open the contact');
select ok(
  (select bool_and(convert_from(body, 'utf8')::jsonb -> 'ttl' = '43200') from net.http_request_queue),
  'birthdays are worth it for the rest of the day');
select private.send_due_reminders();
select is((select count(*) from net.http_request_queue), 2::bigint, 'only once a year');

-- Bins, a day before and on the day.
delete from net.http_request_queue;
insert into public.appointments (title, date, category, remind_before)
select title, pg_temp.berlin()::date + days, 'waste', pg_temp.minutes_to_nine() + days * 1440
from (values ('Gelbe Tonne', 1), ('Schadstoffsammlung', 1)) as v (title, days);
insert into public.appointments (title, date, time, category, remind_before)
values ('Papiertonne', pg_temp.berlin()::date, pg_temp.berlin()::time, 'waste', 0);
select private.send_due_reminders();
select results_eq(
  $$select convert_from(body, 'utf8')::jsonb #>> '{notification,title}',
      split_part(convert_from(body, 'utf8')::jsonb #>> '{notification,body}', ',', 1)
    from net.http_request_queue order by 1$$,
  $$values ('Gelbe Tonne rausstellen', 'Abholung morgen'), ('Papiertonne', 'Heute'), ('Schadstoffsammlung', 'Morgen')$$,
  'bins have to be put out the evening before');

-- Todos: when they are due, then every morning. Independent of the time of day the test runs at.
delete from net.http_request_queue;
delete from public.appointments;
delete from public.contacts;
insert into public.todo_lists (id, name) values ('50000000-0000-0000-0000-000000000001', 'Haus');
insert into public.todos (list_id, title, due_date, due_time, done_at)
select '50000000-0000-0000-0000-000000000001', title, at::date, at::time, done_at from (values
  ('due', pg_temp.berlin(), null),
  ('later', pg_temp.berlin() + interval '1 day', null),
  ('done', pg_temp.berlin(), now()),
  ('undated', null, null)
) as v (title, at, done_at);
select private.send_due_reminders();
select results_eq('select pg_temp.queued()', $$values ('due')$$, 'only open todos that are due are sent');
select alike(
  (select convert_from(body, 'utf8')::jsonb #>> '{notification,body}' from net.http_request_queue),
  'Heute fällig, __:__ Uhr', 'with the time');
select is(
  (select convert_from(body, 'utf8')::jsonb #>> '{notification,url}' from net.http_request_queue),
  '/todos/50000000-0000-0000-0000-000000000001', 'and open their list');
select private.send_due_reminders();
select is((select count(*) from net.http_request_queue), 1::bigint, 'only once at that time');
-- Overdue ones only go out within an hour after 9:00.
delete from net.http_request_queue;
delete from public.todos;
insert into public.todos (list_id, title, due_date)
values ('50000000-0000-0000-0000-000000000001', 'overdue', pg_temp.berlin()::date - 3);
select private.send_due_reminders();
select is(
  (select count(*) from net.http_request_queue),
  (pg_temp.berlin()::time >= '09:00' and pg_temp.berlin()::time < '10:00')::int::bigint,
  'overdue todos are sent again in the morning');

-- Treatments of pets: a day before at 9:00, whatever time it is now.
delete from net.http_request_queue;
delete from public.todos;
insert into public.pets (id, name) values ('60000000-0000-0000-0000-000000000001', 'Bello');
insert into public.pet_treatments (pet_id, name, due_date, remind_before)
select '60000000-0000-0000-0000-000000000001', name, pg_temp.berlin()::date + days, remind_before
from (values
  ('Wurmkur', 1, pg_temp.minutes_to_nine() + 1440),
  ('Impfung', 9, pg_temp.minutes_to_nine() + 1440),
  ('Zahnkontrolle', 1, null)
) as v (name, days, remind_before);
select private.send_due_reminders();
select results_eq(
  $$select n ->> 'title', n ->> 'body', n ->> 'url' from (
      select convert_from(body, 'utf8')::jsonb -> 'notification' as n from net.http_request_queue) q$$,
  $$values ('Wurmkur für Bello', 'Morgen fällig', '/pet')$$, 'treatments are sent before they are due');
select private.send_due_reminders();
select is((select count(*) from net.http_request_queue), 1::bigint, 'only once for each due date');
select throws_ok(
  $$insert into public.pet_treatments (pet_id, name, remind_before)
    values ('60000000-0000-0000-0000-000000000001', 'x', 0)$$,
  '23514', null, 'a reminder needs a due date');

-- Vaccinations of pets: only the latest against a disease, one for all that end on the same day.
delete from net.http_request_queue;
insert into public.pet_vaccinations (pet_id, date, diseases, vaccine, valid_until, remind_before)
select '60000000-0000-0000-0000-000000000001', pg_temp.berlin()::date - ago, diseases, vaccine,
  pg_temp.berlin()::date + 28, pg_temp.minutes_to_nine() + 28 * 1440
from (values
  (300, '{leptospirosis}'::text[], 'L4'),
  (300, '{parainfluenza}', 'Pi'),
  (700, '{leptospirosis}', 'Old')
) as v (ago, diseases, vaccine);
select private.send_due_reminders();
select results_eq(
  $$select n ->> 'title', n ->> 'body', n ->> 'url' from (
      select convert_from(body, 'utf8')::jsonb -> 'notification' as n from net.http_request_queue) q$$,
  $$values ('Impfung für Bello',
    'Gültig bis ' || to_char(pg_temp.berlin()::date + 28, 'DD.MM.YYYY') || ': L4, Pi', '/pet')$$,
  'vaccinations of pets are sent together before they run out');
select private.send_due_reminders();
select is((select count(*) from net.http_request_queue), 1::bigint, 'only once for each end');
select throws_ok(
  $$insert into public.pet_vaccinations (pet_id, date, diseases, remind_before)
    values ('60000000-0000-0000-0000-000000000001', '2027-01-04', '{rabies}', 0)$$,
  '23514', null, 'a reminder needs an end');

insert into net._http_response (id, status_code, content) values
  (-1, 200, '{"gone": ["https://push.example/1"]}'), (-2, 200, '<html>'), (-3, 200, '{}');
select lives_ok('select private.send_due_reminders()', 'answers of any kind are fine');
select results_eq(
  'select endpoint from public.push_subscriptions', $$values ('https://push.example/2')$$,
  'devices that are gone are removed');
select is(
  (select count(*) from cron.job where jobname = 'send-due-reminders'), 1::bigint, 'the job is scheduled');

select * from finish();
rollback;
