-- Fuel prices: access, history and the hourly job.
begin;
create extension if not exists pgtap with schema extensions;
select plan(18);

-- Rolled back at the end, so nothing here is ever sent.
delete from net.http_request_queue;
delete from vault.secrets where name in ('fuel_url', 'push_secret');
delete from private.fuel_prices;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000001', 'member@pgtap.example'),
  ('00000000-0000-0000-0000-000000000002', 'stranger@pgtap.example');
-- Start empty, rolled back at the end.
delete from public.households;
insert into public.households (id, name) values ('a0000000-0000-0000-0000-000000000001', 'Pgtap');
insert into private.household_members (user_id, household_id)
  values ('00000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001');
create function pg_temp.home() returns uuid language sql security definer as $$ select id from public.homes $$;

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000001", "role": "authenticated"}';
select throws_ok($$select public.save_fuel_prices(48, 12, '[]')$$, '42501', null, 'members cannot save prices');
select throws_ok('select private.check_fuel_prices()', '42501', null, 'members cannot start the job');
select throws_ok('select * from private.fuel_places', '42501', null, 'members cannot read places');

set local role service_role;
select lives_ok(
  $$select public.save_fuel_prices(48.5, 12.5,
    '[{"id": "b0000000-0000-0000-0000-000000000001", "e5": 1.849, "e10": null, "diesel": 1.7}]', pg_temp.home())$$,
  'the server saves prices and the place');
reset role;
select is((select count(*) from private.fuel_places), 1::bigint, 'the place is stored');

create function pg_temp.today() returns date language sql as $$ select (now() at time zone 'Europe/Berlin')::date $$;
insert into private.fuel_prices (station_id, checked_at, e5)
select 'b0000000-0000-0000-0000-000000000001', (pg_temp.today() - days + time '12:00') at time zone 'Europe/Berlin' + shift, e5
from (values (1, interval '0', 1.9), (1, interval '10 minutes', 1.8), (1, interval '1 hour', 1.85), (6, interval '0', 1.7), (7, interval '0', 1.6))
  as v (days, shift, e5);

set local role authenticated;
select results_eq(
  $$select date, hour, e5, diesel from public.fuel_history('b0000000-0000-0000-0000-000000000001')$$,
  $$values (pg_temp.today() - 6, 12, 1.7, null::numeric), (pg_temp.today() - 1, 12, 1.8, null),
    (pg_temp.today() - 1, 13, 1.85, null),
    (pg_temp.today(), extract(hour from now() at time zone 'Europe/Berlin')::int, 1.849, 1.7)$$,
  'the history has the lowest price of each hour of the last seven days');
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000002", "role": "authenticated"}';
select is_empty(
  $$select * from public.fuel_history('b0000000-0000-0000-0000-000000000001')$$, 'a stranger sees no history');
set local role anon;
select throws_ok(
  $$select * from public.fuel_history('b0000000-0000-0000-0000-000000000001')$$,
  '42501', null, 'neither does anon');
reset role;

-- The job only works during the day, so the test does as well.
create function pg_temp.is_day() returns boolean language sql as $$
  select extract(hour from now() at time zone 'Europe/Berlin') between 6 and 22
$$;
create function pg_temp.queued() returns bigint language sql as $$ select count(*) from net.http_request_queue $$;
update private.fuel_places set checked_at = now() - interval '2 hours';
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000001"}';
insert into public.cars (name) values ('VW Golf');

select private.check_fuel_prices();
select is(pg_temp.queued(), 0::bigint, 'nothing is sent without address and secret');
select vault.create_secret('https://app.example/api/fuel-stations', 'fuel_url');
select vault.create_secret('s3cret', 'push_secret');

delete from public.cars;
select private.check_fuel_prices();
select is(pg_temp.queued(), 0::bigint, 'nor without a car');
insert into public.cars (name) values ('VW Golf');

select private.check_fuel_prices();
select is(pg_temp.queued(), pg_temp.is_day()::int::bigint, 'a place is checked after an hour');
select ok(
  not pg_temp.is_day() or (select convert_from(body, 'utf8')::jsonb = '{"latitude": 48.5, "longitude": 12.5}'
    and headers ->> 'Authorization' = 'Bearer s3cret' from net.http_request_queue),
  'with its coordinates and the secret');
select private.check_fuel_prices();
select is(pg_temp.queued(), pg_temp.is_day()::int::bigint, 'but not again right away');

update private.fuel_places set checked_at = now() - interval '2 hours';
select public.save_fuel_prices(48.5, 12.5, '[]', pg_temp.home());
select private.check_fuel_prices();
select is(pg_temp.queued(), pg_temp.is_day()::int::bigint, 'a visit counts as a check');

update public.homes set residents = 2;
select is((select count(*) from private.fuel_places), 1::bigint, 'other changes keep the place');
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000001", "role": "authenticated"}';
select lives_ok($$update public.homes set city = 'Landshut'$$, 'a member can move');
reset role;
select is((select count(*) from private.fuel_places), 0::bigint, 'which forgets the place');
select throws_ok(
  $$select public.save_fuel_prices(480, 12.5, '[]', pg_temp.home())$$, '23514', null, 'places are on earth');

select * from finish();
rollback;
