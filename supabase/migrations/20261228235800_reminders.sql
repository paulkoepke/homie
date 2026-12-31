-- Push reminders for appointments. Every minute, a cron job hands the due ones
-- to api/send-push.ts, which signs and sends them. Its address and secret are in
-- the vault as push_url and push_secret; without them, nothing is sent.
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Minutes before the start, or before 9:00 without a time. Null for no reminder.
alter table public.appointments
  add column remind_before integer check (remind_before between 0 and 525600);

-- Devices with notifications turned on, as reported by their browsers.
create table public.push_subscriptions (
  endpoint text primary key check (endpoint like 'https://%'),
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

revoke all on public.push_subscriptions from anon, authenticated;
grant select, insert, update, delete on public.push_subscriptions to authenticated;

alter table public.push_subscriptions enable row level security;

create policy "Household members have full access" on public.push_subscriptions
  for all to authenticated
  using ((select private.is_household_member()))
  with check ((select private.is_household_member()));

-- The reminder last sent for each appointment. Moving it makes a new one due.
create table private.sent_reminders (
  appointment_id uuid primary key references public.appointments (id) on delete cascade,
  remind_at timestamptz not null
);

create function private.send_due_reminders() returns void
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
      select id, title, date, time,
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
    )
    select reminders.* from reminders join sent on sent.appointment_id = reminders.id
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
            to_char(v_due.time, 'HH24:MI" Uhr"')),
          'tag', v_due.id,
          'url', '/appointments'),
        'subscriptions', (
          select jsonb_agg(jsonb_build_object(
            'endpoint', endpoint,
            'keys', jsonb_build_object('p256dh', p256dh, 'auth', auth)))
          from public.push_subscriptions)),
      timeout_milliseconds => 30000)
    where exists (select from public.push_subscriptions);
  end loop;
end
$$;
revoke all on function private.send_due_reminders() from public, anon, authenticated;

select cron.schedule('send-due-reminders', '* * * * *', 'select private.send_due_reminders()');
-- The log of a job that runs every minute would grow forever.
select cron.schedule('clean-up-cron-log', '30 3 * * *',
  $$delete from cron.job_run_details where end_time < now() - interval '7 days'$$);
