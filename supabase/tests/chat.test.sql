-- Chat: access, authors, constraints and notifications.
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000001', 'member@pgtap.example', '{"name": "Alex"}'),
  ('00000000-0000-0000-0000-000000000002', 'stranger@pgtap.example', '{}'),
  ('00000000-0000-0000-0000-000000000003', 'nameless@pgtap.example', '{}');
-- Start empty, rolled back at the end.
delete from public.households;
insert into public.households (id, name) values ('a0000000-0000-0000-0000-000000000001', 'Pgtap');
insert into private.household_members (user_id, household_id) values
  ('00000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001');

set local role anon;
select throws_ok('select * from public.chat_messages', '42501', null, 'anon cannot read messages');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000001", "role": "authenticated"}';
select lives_ok($$insert into public.chat_messages (text) values ('Hallo')$$, 'a member can write');
select throws_ok(
  $$insert into public.chat_messages (text, author_name) values ('x', 'Someone')$$,
  '42501', null, 'but not in the name of someone else');
select throws_ok(
  $$insert into public.chat_messages (text) values (E' ')$$, '23514', null, 'messages cannot be blank');
select throws_ok($$update public.chat_messages set text = 'x'$$, '42501', null, 'messages cannot be changed');
select throws_ok('delete from public.chat_messages', '42501', null, 'or deleted');

set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000003", "role": "authenticated"}';
insert into public.chat_messages (text) values ('Hi');
select results_eq(
  'select author_name, text from public.chat_messages order by seq',
  $$values ('Alex', 'Hallo'), ('nameless', 'Hi')$$, 'everyone sees all messages with their authors');

set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000002", "role": "authenticated"}';
select is_empty('select * from public.chat_messages', 'a stranger sees no messages');
select throws_ok($$insert into public.chat_messages (text) values ('x')$$, '42501', null, 'a stranger cannot write');

reset role;
-- Rolled back at the end, so nothing here is ever sent.
delete from net.http_request_queue;
delete from vault.secrets where name in ('push_url', 'push_secret');
create function pg_temp.queued(p_path text[]) returns setof text language sql as $$
  select convert_from(body, 'utf8')::jsonb #>> p_path from net.http_request_queue
$$;

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000003", "role": "authenticated"}';
insert into public.push_subscriptions values
  ('https://push.example/3', 'k', 'a'), ('https://push.example/shared', 'k', 'a');
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000001", "role": "authenticated"}';
insert into public.push_subscriptions values ('https://push.example/1', 'k', 'a');
insert into public.push_subscriptions values ('https://push.example/shared', 'k', 'a')
  on conflict (endpoint) do update set auth = excluded.auth;
select lives_ok(
  $$insert into public.chat_messages (text) values ('Quiet')$$, 'writing works without address and secret');
reset role;
select is_empty('select * from net.http_request_queue', 'but nothing is sent');

select vault.create_secret('https://app.example/api/send-push', 'push_url');
select vault.create_secret('s3cret', 'push_secret');
set local role authenticated;
insert into public.chat_messages (text) values (repeat('x', 4000));
reset role;
select results_eq(
  $$select pg_temp.queued('{notification,title}')$$, $$values ('Alex')$$, 'a message is sent with its author');
select is(
  (select char_length(pg_temp.queued('{notification,body}'))), 200, 'and shortened');
select results_eq($$select pg_temp.queued('{notification,url}')$$, $$values ('/chat')$$, 'it opens the chat');
select results_eq(
  $$select jsonb_path_query_array(convert_from(body, 'utf8')::jsonb, '$.subscriptions[*].endpoint') from net.http_request_queue$$,
  $$values ('["https://push.example/3"]'::jsonb)$$,
  'only to the others, and a device belongs to whoever used it last');

delete from auth.users where id = '00000000-0000-0000-0000-000000000001';
select results_eq(
  $$select author_name, user_id from public.chat_messages where text = 'Hallo'$$,
  $$values ('Alex', null::uuid)$$, 'messages survive a deleted account');

select * from finish();
rollback;
