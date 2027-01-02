-- People can be linked to an account, so that reminders about their documents only go to them.
alter table public.people add column user_id uuid references auth.users (id) on delete set null;
create index people_user_id_idx on public.people (user_id);

-- Those that were created from the accounts have the same name. Only where it is unambiguous.
with matches as (
  select p.id, m.user_id,
    count(*) over (partition by p.id) as accounts, count(*) over (partition by m.user_id) as people
  from public.people p
  join private.household_members m on m.household_id = p.household_id
  join auth.users u on u.id = m.user_id
  where lower(trim(u.raw_user_meta_data ->> 'name')) = lower(trim(p.name))
)
update public.people p set user_id = matches.user_id
from matches where matches.id = p.id and matches.accounts = 1 and matches.people = 1;

-- Whoever leaves a household no longer gets its reminders, they go to everyone again.
create function private.unlink_person() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.people set user_id = null
  where user_id = old.user_id and household_id = old.household_id;
  return null;
end
$$;
revoke all on function private.unlink_person() from public, anon, authenticated;
create trigger unlink_person_on_delete after delete on private.household_members
  for each row execute function private.unlink_person();
create trigger unlink_person_on_move after update of household_id on private.household_members
  for each row when (old.household_id <> new.household_id) execute function private.unlink_person();

-- Only to the devices of the person. Without an account, as for children, to the whole household.
create or replace function private.send_document_reminders(p_today date) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_url text := (select decrypted_secret from vault.decrypted_secrets where name = 'push_url');
  v_secret text := (select decrypted_secret from vault.decrypted_secrets where name = 'push_secret');
  v_due record;
begin
  if v_url is null or v_secret is null then return; end if;

  for v_due in
    select d.id, d.expiry_date,
      case d.kind
        when 'id_card' then 'Personalausweis'
        when 'passport' then 'Reisepass'
        when 'driving_license' then 'Führerschein'
        else d.name end || coalesce(' von ' || p.name, '') as title,
      jsonb_agg(jsonb_build_object(
        'endpoint', s.endpoint,
        'keys', jsonb_build_object('p256dh', s.p256dh, 'auth', s.auth))) as subscriptions
    from public.identity_documents d
    left join public.people p on p.id = d.person_id
    join public.push_subscriptions s on s.household_id = d.household_id
      and (p.user_id is null or s.user_id = p.user_id)
    where p_today in ((d.expiry_date - interval '3 months')::date, d.expiry_date - 28)
    group by d.id, p.name
  loop
    perform net.http_post(
      url => v_url,
      headers => jsonb_build_object(
        'Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_secret),
      body => jsonb_build_object(
        'notification', jsonb_build_object(
          'title', v_due.title || ' läuft bald ab',
          'body', 'Gültig bis ' || to_char(v_due.expiry_date, 'DD.MM.YYYY'),
          'tag', v_due.id, 'renotify', true, 'url', '/documents'),
        'ttl', 43200,
        'subscriptions', v_due.subscriptions),
      timeout_milliseconds => 30000);
  end loop;
end
$$;
