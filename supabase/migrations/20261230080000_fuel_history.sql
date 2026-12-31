-- Fuel prices of the last days. api/fuel-stations.ts stores them whenever it asks Tankerkönig: when
-- someone opens the page of the car, and once an hour for this job. Its address is in the vault as
-- fuel_url, the secret is push_secret; without them, only the visits are stored.

-- Not in public: only used through the functions below, and not worth a backup.
-- Where the home of a household is, as last found by one of its devices.
create table private.fuel_places (
  home_id uuid primary key references public.homes (id) on delete cascade,
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  checked_at timestamptz not null default now()
);
alter table private.fuel_places enable row level security;
revoke all on private.fuel_places from public, anon, authenticated;

-- Shared by all households, as the prices are public. Euros per liter, null if not sold.
create table private.fuel_prices (
  station_id uuid not null,
  checked_at timestamptz not null default now(),
  e5 numeric(4, 3),
  e10 numeric(4, 3),
  diesel numeric(4, 3),
  primary key (station_id, checked_at)
);
create index fuel_prices_checked_at_idx on private.fuel_prices (checked_at);
alter table private.fuel_prices enable row level security;
revoke all on private.fuel_prices from public, anon, authenticated;

-- The old place is wrong after a move. The next visit of the page adds the new one.
create function private.forget_fuel_place() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from private.fuel_places where home_id = new.id;
  return null;
end
$$;
revoke all on function private.forget_fuel_place() from public, anon, authenticated;

create trigger forget_fuel_place
  after update of street, house_number, postal_code, city on public.homes
  for each row
  when ((old.street, old.house_number, old.postal_code, old.city)
    is distinct from (new.street, new.house_number, new.postal_code, new.city))
  execute function private.forget_fuel_place();

-- Only for the server. p_home_id is null for the job, which does not learn a new place.
create function public.save_fuel_prices(
  p_latitude double precision, p_longitude double precision, p_prices jsonb, p_home_id uuid default null
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_home_id is not null then
    insert into private.fuel_places (home_id, latitude, longitude)
    values (p_home_id, p_latitude, p_longitude)
    on conflict (home_id) do update
      set latitude = excluded.latitude, longitude = excluded.longitude;
  end if;
  -- The job can wait another hour, also for neighbors with the same place.
  update private.fuel_places set checked_at = now()
  where latitude = p_latitude and longitude = p_longitude;

  insert into private.fuel_prices (station_id, e5, e10, diesel)
  select id, e5, e10, diesel
  from jsonb_to_recordset(p_prices) as p (id uuid, e5 numeric, e10 numeric, diesel numeric)
  on conflict do nothing;
end
$$;
revoke all on function public.save_fuel_prices(double precision, double precision, jsonb, uuid)
  from public, anon, authenticated;
grant execute on function public.save_fuel_prices(double precision, double precision, jsonb, uuid)
  to service_role;

-- The lowest prices of a station for each hour of the last seven days, without hours that have none.
create function public.fuel_history(p_station_id uuid)
returns table (date date, hour integer, e5 numeric, e10 numeric, diesel numeric)
language sql stable security definer set search_path = '' as $$
  select (checked_at at time zone 'Europe/Berlin')::date,
    extract(hour from checked_at at time zone 'Europe/Berlin')::integer,
    min(p.e5), min(p.e10), min(p.diesel)
  from private.fuel_prices p
  where station_id = p_station_id
    and (checked_at at time zone 'Europe/Berlin')::date > (now() at time zone 'Europe/Berlin')::date - 7
    and (select private.household_id()) is not null
  group by 1, 2
  order by 1, 2;
$$;
revoke all on function public.fuel_history(uuid) from public, anon;
grant execute on function public.fuel_history(uuid) to authenticated;

-- At most one place at a time, as the key of Tankerkönig allows one request per minute.
create function private.check_fuel_prices() returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_url text := (select decrypted_secret from vault.decrypted_secrets where name = 'fuel_url');
  v_secret text := (select decrypted_secret from vault.decrypted_secrets where name = 'push_secret');
  v_place record;
begin
  if v_url is null or v_secret is null then return; end if;
  -- Prices hardly change at night, and most stations are closed.
  if extract(hour from now() at time zone 'Europe/Berlin') not between 6 and 22 then return; end if;

  select p.latitude, p.longitude into v_place
  from private.fuel_places p
    join public.homes h on h.id = p.home_id
    join public.households o on o.id = h.household_id
  -- A bit less than an hour, so that no hour is skipped.
  where p.checked_at <= now() - interval '55 minutes'
    and o.locked_at is null
    and exists (select from public.cars c where c.household_id = o.id)
  order by p.checked_at
  limit 1;
  if not found then return; end if;

  -- Before the answer, so that a failure is not repeated every minute.
  update private.fuel_places set checked_at = now()
  where latitude = v_place.latitude and longitude = v_place.longitude;

  perform net.http_post(
    url => v_url,
    headers => jsonb_build_object(
      'Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_secret),
    body => jsonb_build_object('latitude', v_place.latitude, 'longitude', v_place.longitude),
    timeout_milliseconds => 30000);
end
$$;
revoke all on function private.check_fuel_prices() from public, anon, authenticated;

select cron.schedule('check-fuel-prices', '* * * * *', 'select private.check_fuel_prices()');
select cron.schedule('clean-up-fuel-prices', '40 3 * * *',
  $$delete from private.fuel_prices where checked_at < now() - interval '7 days'$$);
