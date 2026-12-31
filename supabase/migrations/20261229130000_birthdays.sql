-- Birthdays of contacts. The app shows them among the appointments, they are not stored there.
alter table public.contacts
  add column birthday date,
  -- Otherwise only the day and month of the birthday count.
  add column birth_year_known boolean not null default true,
  -- Minutes before 9:00 on the birthday. Null for no reminder.
  add column birthday_remind_before integer check (birthday_remind_before between 0 and 525600),
  add constraint contacts_reminder_needs_birthday
    check (birthday is not null or birthday_remind_before is null);

-- The reminder last sent for each birthday, as in private.sent_reminders.
create table private.sent_birthday_reminders (
  contact_id uuid primary key references public.contacts (id) on delete cascade,
  remind_at timestamptz not null
);

-- Birthdays are new, everything else is as before.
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
        -- In local time, so that a day before keeps the time across DST.
        (date + coalesce(time, '09:00') - make_interval(mins => remind_before))
          at time zone 'Europe/Berlin' as remind_at
      from public.appointments
      where remind_before is not null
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
    )
    select id, household_id, title, date, to_char(time, 'HH24:MI" Uhr"') as detail,
      '/appointments' as url, interval '1 hour' as valid_for
    from reminders join sent on sent.appointment_id = reminders.id
    union all
    select id, household_id, name || ' hat Geburtstag', date, 'wird ' || nullif(age, 0),
      -- Until the evening, so that "Morgen" is still right when a phone was off.
      '/contacts/' || id, interval '12 hours'
    from birthdays join sent_birthdays
      on sent_birthdays.contact_id = birthdays.id and sent_birthdays.remind_at = birthdays.remind_at
  loop
    perform net.http_post(
      url => v_url,
      headers => jsonb_build_object(
        'Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_secret),
      body => jsonb_build_object(
        'notification', jsonb_build_object(
          'title', v_due.title,
          'body', concat_ws(', ',
            case v_due.date - v_today
              when 0 then 'Heute'
              when 1 then 'Morgen'
              else to_char(v_due.date, 'DD.MM.YYYY')
            end,
            v_due.detail),
          'tag', v_due.id,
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
