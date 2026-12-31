-- Chat messages are pushed to the devices of everyone else in the household.

-- Whose device it is. Null for those from before, until the app is opened there again.
alter table public.push_subscriptions
  add column user_id uuid references auth.users (id) on delete cascade;

-- A trigger instead of a default, because a known device is only updated when it is saved again,
-- maybe by someone else.
create function private.set_subscription_user() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.user_id := (select auth.uid());
  return new;
end
$$;
create trigger set_subscription_user before insert or update on public.push_subscriptions
  for each row execute function private.set_subscription_user();

-- Devices that are gone are removed by private.send_due_reminders().
create function private.push_chat_message() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_url text := (select decrypted_secret from vault.decrypted_secrets where name = 'push_url');
  v_secret text := (select decrypted_secret from vault.decrypted_secrets where name = 'push_secret');
  v_subscriptions jsonb := (
    select jsonb_agg(jsonb_build_object(
      'endpoint', endpoint,
      'keys', jsonb_build_object('p256dh', p256dh, 'auth', auth)))
    from public.push_subscriptions
    where household_id = new.household_id and user_id is distinct from new.user_id);
begin
  if v_url is null or v_secret is null or v_subscriptions is null then return null; end if;

  perform net.http_post(
    url => v_url,
    headers => jsonb_build_object(
      'Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_secret),
    body => jsonb_build_object(
      'notification', jsonb_build_object(
        'title', coalesce(nullif(new.author_name, ''), 'Neue Nachricht'),
        -- Push services only accept about 4 KB.
        'body', case when char_length(new.text) > 200 then left(new.text, 199) || '…' else new.text end,
        'tag', new.id,
        'url', '/chat'),
      'ttl', 86400,
      'subscriptions', v_subscriptions),
    timeout_milliseconds => 30000);
  return null;
end
$$;
revoke all on function private.push_chat_message() from public, anon, authenticated;
create trigger push_chat_message after insert on public.chat_messages
  for each row execute function private.push_chat_message();
