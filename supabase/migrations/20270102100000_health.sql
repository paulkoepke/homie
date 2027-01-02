-- Preventive checks and vaccinations. Unlike everything else, people only see their own rows, not
-- those of their household. What is recommended is in the app (health-checks.ts, vaccines.ts).
create table public.health_profiles (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  birthday date,
  -- Whose checks are shown.
  checks_for text check (checks_for in ('male', 'female', 'all')),
  -- When something is due next, calculated by the app, for the push notifications.
  check_dates date[] not null default '{}' check (cardinality(check_dates) <= 50),
  vaccine_dates date[] not null default '{}' check (cardinality(vaccine_dates) <= 50),
  -- What is due on the vaccine_dates, in the same order.
  vaccine_names text[] not null default '{}',
  household_id uuid not null default private.household_id()
    references public.households (id) on delete cascade,
  constraint health_profiles_vaccine_names check (cardinality(vaccine_names) = cardinality(vaccine_dates))
);

-- The last time of each check. The id is the primary key because realtime sends the one of deleted
-- rows to everyone, which must not tell what the row was about.
create table public.health_checks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  check_id text not null check (char_length(check_id) between 1 and 50),
  last_date date,
  -- Null for the recommended interval.
  interval_months smallint check (interval_months between 1 and 240),
  hidden boolean not null default false,
  household_id uuid not null default private.household_id()
    references public.households (id) on delete cascade,
  unique (user_id, check_id)
);

create table public.vaccinations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date date not null,
  -- One shot often protects from several.
  diseases text[] not null check (cardinality(diseases) between 1 and 20),
  vaccine text not null default '',
  batch text not null default '',
  practice text not null default '',
  -- Set by hand, wins over the recommended interval.
  next_date date,
  created_at timestamptz not null default now(),
  household_id uuid not null default private.household_id()
    references public.households (id) on delete cascade,
  constraint vaccinations_next_date check (next_date > date)
);
create index vaccinations_user_id_idx on public.vaccinations (user_id);

create table public.vaccine_settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  disease text not null check (char_length(disease) between 1 and 50),
  -- The basic vaccinations were done, without an entry for each of them.
  complete boolean not null default false,
  hidden boolean not null default false,
  household_id uuid not null default private.household_id()
    references public.households (id) on delete cascade,
  unique (user_id, disease)
);

do $$
declare
  v_table text;
begin
  foreach v_table in array array['health_profiles', 'health_checks', 'vaccinations', 'vaccine_settings'] loop
    execute format('create index on public.%I (household_id)', v_table);
    execute format('revoke all on public.%I from anon, authenticated', v_table);
    execute format('grant select, insert, update, delete on public.%I to authenticated', v_table);
    execute format('alter table public.%I enable row level security', v_table);
    execute format(
      'create policy "People have full access to their own rows" on public.%I
        for all to authenticated
        using (user_id = (select auth.uid()) and household_id = (select private.household_id()))
        with check (user_id = (select auth.uid()) and household_id = (select private.household_id()))', v_table);
    execute format('alter publication supabase_realtime add table public.%I', v_table);
  end loop;
end
$$;

-- The rows belong to the person, so they move along to another household.
create function private.move_health_data() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.health_profiles set household_id = new.household_id where user_id = new.user_id;
  update public.health_checks set household_id = new.household_id where user_id = new.user_id;
  update public.vaccinations set household_id = new.household_id where user_id = new.user_id;
  update public.vaccine_settings set household_id = new.household_id where user_id = new.user_id;
  return null;
end
$$;
revoke all on function private.move_health_data() from public, anon, authenticated;
create trigger move_health_data after insert or update of household_id on private.household_members
  for each row execute function private.move_health_data();

-- Reminds people on their own devices of what is due on the given day.
create function private.send_health_reminders(p_today date) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_url text := (select decrypted_secret from vault.decrypted_secrets where name = 'push_url');
  v_secret text := (select decrypted_secret from vault.decrypted_secrets where name = 'push_secret');
  v_due record;
begin
  if v_url is null or v_secret is null then return; end if;

  for v_due in
    with due as (
      -- Does not say which check, because others may see the lock screen.
      select user_id, household_id, 'Vorsorge' as title,
        'Eine Vorsorgeuntersuchung ist wieder dran.' as body, '/health-checks' as url
      from public.health_profiles where p_today = any (check_dates)
      union all
      select p.user_id, p.household_id, 'Impfung fällig',
        left(string_agg(distinct v.name, ', '), 200), '/vaccinations'
      from public.health_profiles p
      cross join lateral unnest(p.vaccine_dates, p.vaccine_names) as v (date, name)
      where v.date = p_today
      group by p.user_id, p.household_id
    )
    select due.title, due.body, due.url, jsonb_agg(jsonb_build_object(
      'endpoint', s.endpoint,
      'keys', jsonb_build_object('p256dh', s.p256dh, 'auth', s.auth))) as subscriptions
    from due join public.push_subscriptions s using (user_id, household_id)
    group by user_id, due.title, due.body, due.url
  loop
    perform net.http_post(
      url => v_url,
      headers => jsonb_build_object(
        'Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_secret),
      body => jsonb_build_object(
        'notification', jsonb_build_object(
          'title', v_due.title, 'body', v_due.body, 'tag', v_due.url, 'renotify', true, 'url', v_due.url),
        'ttl', 43200,
        'subscriptions', v_due.subscriptions),
      timeout_milliseconds => 30000);
  end loop;
end
$$;
revoke all on function private.send_health_reminders(date) from public, anon, authenticated;

-- Cron runs in UTC, so one of the two is at 9:00 in Germany, in summer and in winter.
select cron.schedule('send-health-reminders', '0 7,8 * * *', $$
  select private.send_health_reminders((now() at time zone 'Europe/Berlin')::date)
  where extract(hour from now() at time zone 'Europe/Berlin') = 9$$);
