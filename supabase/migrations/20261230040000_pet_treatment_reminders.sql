-- Reminders for what a pet needs next.
alter table public.pet_treatments
  -- Minutes before 9:00 on the due date. Null for no reminder.
  add column remind_before integer check (remind_before between 0 and 525600),
  add constraint pet_treatments_reminder_needs_due_date
    check (due_date is not null or remind_before is null);

-- The reminder last sent for each treatment, as in private.sent_reminders.
create table private.sent_treatment_reminders (
  treatment_id uuid primary key references public.pet_treatments (id) on delete cascade,
  remind_at timestamptz not null
);

-- Treatments are new, everything else is as before.
create or replace function private.send_due_reminders() returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_url text := (select decrypted_secret from vault.decrypted_secrets where name = 'push_url');
  v_secret text := (select decrypted_secret from vault.decrypted_secrets where name = 'push_secret');
  v_today date := (now() at time zone 'Europe/Berlin')::date;
  v_due record;
begin
  if v_url is null or v_secret is null then return; end if;

  -- Earlier answers list the devices that no longer accept notifications.
  delete from public.push_subscriptions
  where endpoint in (
    select jsonb_array_elements_text(
      case when content is json object then content::jsonb -> 'gone' end)
    from net._http_response
    where status_code = 200);

  for v_due in
    with reminders as (
      select id, household_id, title, date, time,
        -- Hazardous waste is brought to the collection point, there is no bin for it.
        category = 'waste' and date = v_today + 1 and title not ilike 'Schadstoff%' as put_out,
        -- In local time, so that a day before keeps the time across DST.
        (date + coalesce(time, '09:00') - make_interval(mins => remind_before))
          at time zone 'Europe/Berlin' as remind_at
      from (
        select a.id, a.household_id, a.title, day as date, a.time, a.category, a.remind_before
        from public.appointments a
        -- The only days whose reminder can be due within the last hour.
        cross join lateral (
          select (now() at time zone 'Europe/Berlin' + make_interval(mins => a.remind_before))::date - ago as day
          from generate_series(0, 1) as ago
        ) as near
        cross join lateral (
          select ((extract(year from day) - extract(year from a.date)) * 12
            + extract(month from day) - extract(month from a.date))::int as months
        ) as since
        where a.remind_before is not null and (day = a.date or day > a.date and case a.repeat_unit
          when 'week' then (day - a.date) % 7 = 0
          -- The 31st becomes the last day of a shorter month, as in addInterval().
          when 'month' then day = (a.date + make_interval(months => months))::date
          when 'year' then months % 12 = 0 and day = (a.date + make_interval(months => months))::date
        end)
      ) as occurrences
    ), sent as (
      insert into private.sent_reminders (appointment_id, remind_at)
      select id, remind_at from reminders
      -- Late ones are only worth sending after a short outage.
      where remind_at <= now() and remind_at > now() - interval '1 hour'
      on conflict (appointment_id) do update set remind_at = excluded.remind_at
        where sent_reminders.remind_at <> excluded.remind_at
      returning appointment_id
    ), birthdays as (
      select id, household_id, trim(first_name || ' ' || last_name) as name, date,
        case when birth_year_known then extract(year from date) - extract(year from birthday) end as age,
        (date + time '09:00' - make_interval(mins => birthday_remind_before))
          at time zone 'Europe/Berlin' as remind_at
      from public.contacts
      -- Next year as well, for reminders in December. February 29 becomes 28 in other years.
      cross join generate_series(0, 1) as ahead
      cross join lateral (
        select (birthday + make_interval(
          years => (extract(year from v_today) - extract(year from birthday))::int + ahead))::date as date
      ) as next
      where birthday_remind_before is not null
    ), sent_birthdays as (
      insert into private.sent_birthday_reminders as sent (contact_id, remind_at)
      select id, remind_at from birthdays
      where remind_at <= now() and remind_at > now() - interval '1 hour'
      on conflict (contact_id) do update set remind_at = excluded.remind_at
        where sent.remind_at <> excluded.remind_at
      returning contact_id, remind_at
    ), due_todos as (
      select t.id, t.household_id, t.list_id, t.title, t.due_date, t.due_time,
        -- When it is due, and then every morning until it is done.
        case when v_today > t.due_date and now() >= m.nine then m.nine
          else (t.due_date + coalesce(t.due_time, '09:00')) at time zone 'Europe/Berlin' end as remind_at
      from public.todos t
      cross join (select (v_today + time '09:00') at time zone 'Europe/Berlin' as nine) m
      where t.done_at is null and t.due_date <= v_today
    ), sent_todos as (
      insert into private.sent_todo_reminders as sent (todo_id, remind_at)
      select id, remind_at from due_todos
      where remind_at <= now() and remind_at > now() - interval '1 hour'
      on conflict (todo_id) do update set remind_at = excluded.remind_at
        where sent.remind_at <> excluded.remind_at
      returning todo_id
    ), treatments as (
      select t.id, t.household_id, t.name || ' für ' || p.name as title, t.due_date,
        (t.due_date + time '09:00' - make_interval(mins => t.remind_before))
          at time zone 'Europe/Berlin' as remind_at
      from public.pet_treatments t join public.pets p on p.id = t.pet_id
      where t.remind_before is not null
    ), sent_treatments as (
      insert into private.sent_treatment_reminders as sent (treatment_id, remind_at)
      select id, remind_at from treatments
      where remind_at <= now() and remind_at > now() - interval '1 hour'
      on conflict (treatment_id) do update set remind_at = excluded.remind_at
        where sent.remind_at <> excluded.remind_at
      returning treatment_id
    )
    select id, household_id, case when put_out then title || ' rausstellen' else title end as title,
      date, to_char(time, 'HH24:MI" Uhr"') as detail,
      case when put_out then 'Abholung morgen' end as body,
      '/appointments' as url, interval '1 hour' as valid_for
    from reminders join sent on sent.appointment_id = reminders.id
    union all
    select id, household_id, name || ' hat Geburtstag', date, 'wird ' || nullif(age, 0), null,
      -- Until the evening, so that "Morgen" is still right when a phone was off.
      '/contacts/' || id, interval '12 hours'
    from birthdays join sent_birthdays
      on sent_birthdays.contact_id = birthdays.id and sent_birthdays.remind_at = birthdays.remind_at
    union all
    select id, household_id, title, due_date, null,
      case when due_date = v_today
        then concat_ws(', ', 'Heute fällig', to_char(due_time, 'HH24:MI" Uhr"'))
        else 'Fällig seit ' || to_char(due_date, 'DD.MM.YYYY') end,
      '/todos/' || list_id, interval '12 hours'
    from due_todos join sent_todos on sent_todos.todo_id = due_todos.id
    union all
    select id, household_id, title, due_date, null,
      case due_date - v_today
        when 0 then 'Heute fällig'
        when 1 then 'Morgen fällig'
        else 'Fällig am ' || to_char(due_date, 'DD.MM.YYYY') end,
      '/pet', interval '12 hours'
    from treatments join sent_treatments on sent_treatments.treatment_id = treatments.id
  loop
    perform net.http_post(
      url => v_url,
      headers => jsonb_build_object(
        'Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_secret),
      body => jsonb_build_object(
        'notification', jsonb_build_object(
          'title', v_due.title,
          'body', coalesce(v_due.body, concat_ws(', ',
            case v_due.date - v_today
              when 0 then 'Heute'
              when 1 then 'Morgen'
              else to_char(v_due.date, 'DD.MM.YYYY')
            end,
            v_due.detail)),
          'tag', v_due.id,
          -- Yesterday's one may still be there and would be replaced without a sound.
          'renotify', true,
          'url', v_due.url),
        'ttl', extract(epoch from v_due.valid_for)::int,
        'subscriptions', (
          select jsonb_agg(jsonb_build_object(
            'endpoint', endpoint,
            'keys', jsonb_build_object('p256dh', p256dh, 'auth', auth)))
          from public.push_subscriptions
          where household_id = v_due.household_id)),
      timeout_milliseconds => 30000)
    where exists (
      select from public.push_subscriptions where household_id = v_due.household_id);
  end loop;
end
$$;
