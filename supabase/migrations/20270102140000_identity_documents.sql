-- When identity cards, passports and driving licenses expire. No numbers or pictures on purpose.
create type public.identity_document_kind as enum ('id_card', 'passport', 'driving_license', 'other');

create table public.identity_documents (
  id uuid primary key default gen_random_uuid(),
  kind public.identity_document_kind not null,
  -- Only for the other kind.
  name text not null default '' check (char_length(name) <= 100),
  -- The last day it is valid.
  expiry_date date not null,
  -- It stays when the person is deleted.
  person_id uuid,
  created_at timestamptz not null default now(),
  household_id uuid not null default private.household_id()
    references public.households (id) on delete cascade,
  foreign key (person_id, household_id)
    references public.people (id, household_id) on delete set null (person_id),
  constraint identity_documents_other_needs_name check (kind <> 'other' or trim(name) <> '')
);
create index identity_documents_person_id_idx on public.identity_documents (person_id);
create index identity_documents_household_id_idx on public.identity_documents (household_id);

revoke all on public.identity_documents from anon, authenticated;
grant select, insert, update, delete on public.identity_documents to authenticated;
alter table public.identity_documents enable row level security;
create policy "Members have full access to their household" on public.identity_documents
  for all to authenticated
  using (household_id = (select private.household_id()))
  with check (household_id = (select private.household_id()));
alter publication supabase_realtime add table public.identity_documents;

-- Reminds households three months and again four weeks before a document expires.
create function private.send_document_reminders(p_today date) returns void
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
revoke all on function private.send_document_reminders(date) from public, anon, authenticated;

-- Cron runs in UTC, so one of the two is at 9:00 in Germany, in summer and in winter.
select cron.schedule('send-document-reminders', '0 7,8 * * *', $$
  select private.send_document_reminders((now() at time zone 'Europe/Berlin')::date)
  where extract(hour from now() at time zone 'Europe/Berlin') = 9$$);
