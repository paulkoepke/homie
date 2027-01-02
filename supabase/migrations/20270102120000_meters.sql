-- Meters for electricity, gas, water and heat. The app calculates the consumption from the readings.
create type public.meter_kind as enum ('electricity', 'gas', 'water', 'hot_water', 'heat', 'other');

create table public.meters (
  id uuid primary key default gen_random_uuid(),
  name text not null check (trim(name) <> ''),
  kind public.meter_kind not null,
  -- What the meter shows.
  unit text not null check (char_length(trim(unit)) between 1 and 20),
  number text not null default '',
  -- Spreads the consumption over the year like heating instead of evenly.
  seasonal boolean not null default false,
  -- The percentage of a seasonal meter that is even all year, for hot water.
  even_share smallint not null default 0 check (even_share between 0 and 100),
  -- From the gas bill, both turn cubic meters into kWh.
  calorific_value numeric(6, 4) check (calorific_value between 5 and 15),
  state_number numeric(6, 4) check (state_number between 0.5 and 1.5),
  -- In euros per unit, for gas per kWh.
  unit_price numeric(12, 6) check (unit_price >= 0),
  -- Both in euros per month.
  base_price numeric(10, 2) check (base_price >= 0),
  installment numeric(10, 2) check (installment >= 0),
  -- The bill is for a year from this day on, every year. Null for January 1.
  billing_start date,
  -- On this day of every month, at 9:00 in Germany.
  remind_day smallint check (remind_day between 1 and 28),
  created_at timestamptz not null default now(),
  household_id uuid not null default private.household_id()
    references public.households (id) on delete cascade,
  unique (id, household_id)
);
create index meters_household_id_idx on public.meters (household_id);

create table public.meter_readings (
  id uuid primary key default gen_random_uuid(),
  meter_id uuid not null,
  date date not null,
  value numeric(12, 3) not null check (value >= 0),
  -- Set when the meter was exchanged on that day: where the new one starts. The value is the last
  -- one of the old meter.
  new_start numeric(12, 3) check (new_start >= 0),
  created_at timestamptz not null default now(),
  household_id uuid not null default private.household_id()
    references public.households (id) on delete cascade,
  foreign key (meter_id, household_id) references public.meters (id, household_id) on delete cascade
);
create index meter_readings_meter_id_idx on public.meter_readings (meter_id);
create index meter_readings_household_id_idx on public.meter_readings (household_id);

do $$
declare
  v_table text;
begin
  foreach v_table in array array['meters', 'meter_readings'] loop
    execute format('revoke all on public.%I from anon, authenticated', v_table);
    execute format('grant select, insert, update, delete on public.%I to authenticated', v_table);
    execute format('alter table public.%I enable row level security', v_table);
    execute format(
      'create policy "Members have full access to their household" on public.%I
        for all to authenticated
        using (household_id = (select private.household_id()))
        with check (household_id = (select private.household_id()))', v_table);
    execute format('alter publication supabase_realtime add table public.%I', v_table);
  end loop;
end
$$;

-- Reminds households to read their meters, in one notification for all of them.
create function private.send_meter_reminders(p_today date) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_url text := (select decrypted_secret from vault.decrypted_secrets where name = 'push_url');
  v_secret text := (select decrypted_secret from vault.decrypted_secrets where name = 'push_secret');
  v_due record;
begin
  if v_url is null or v_secret is null then return; end if;

  for v_due in
    with due as (
      select m.household_id, left(string_agg(m.name, ', ' order by m.name), 200) as body
      from public.meters m
      where m.remind_day = extract(day from p_today)
        -- Not if someone was faster.
        and not exists (
          select from public.meter_readings r where r.meter_id = m.id and r.date > p_today - 4)
      group by m.household_id
    )
    select due.body, jsonb_agg(jsonb_build_object(
      'endpoint', s.endpoint,
      'keys', jsonb_build_object('p256dh', s.p256dh, 'auth', s.auth))) as subscriptions
    from due join public.push_subscriptions s using (household_id)
    group by due.household_id, due.body
  loop
    perform net.http_post(
      url => v_url,
      headers => jsonb_build_object(
        'Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_secret),
      body => jsonb_build_object(
        'notification', jsonb_build_object(
          'title', 'Zähler ablesen', 'body', v_due.body, 'tag', '/consumption', 'renotify', true,
          'url', '/consumption'),
        'ttl', 43200,
        'subscriptions', v_due.subscriptions),
      timeout_milliseconds => 30000);
  end loop;
end
$$;
revoke all on function private.send_meter_reminders(date) from public, anon, authenticated;

-- Cron runs in UTC, so one of the two is at 9:00 in Germany, in summer and in winter.
select cron.schedule('send-meter-reminders', '0 7,8 * * *', $$
  select private.send_meter_reminders((now() at time zone 'Europe/Berlin')::date)
  where extract(hour from now() at time zone 'Europe/Berlin') = 9$$);
