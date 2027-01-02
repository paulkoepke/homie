-- Identity documents and the reminders before they expire.
begin;
create extension if not exists pgtap with schema extensions;
select plan(15);

delete from net.http_request_queue;
delete from vault.secrets where name in ('push_url', 'push_secret');
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000001', 'one@pgtap.example'),
  ('00000000-0000-0000-0000-000000000002', 'two@pgtap.example');
-- Start empty, rolled back at the end.
delete from public.households;
insert into public.households (id, name) values ('a0000000-0000-0000-0000-000000000001', 'Pgtap');
insert into private.household_members (user_id, household_id) values
  ('00000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001');

set local role anon;
select throws_ok('select * from public.identity_documents', '42501', null, 'anon cannot read documents');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000001", "role": "authenticated"}';
insert into public.people (name, color) values ('Alex', 'blue');
select lives_ok(
  $$insert into public.identity_documents (kind, name, expiry_date, person_id)
    select v.kind::public.identity_document_kind, v.name, v.expiry_date::date, p.id
    from (values ('passport', '', '2027-08-31', 'Alex'), ('other', 'Visum', '2027-09-30', null))
      as v (kind, name, expiry_date, person)
    left join public.people p on p.name = v.person$$,
  'a member can add documents');
select throws_ok(
  $$insert into public.identity_documents (kind, name, expiry_date) values ('other', ' ', '2027-08-31')$$,
  '23514', null, 'other documents need a name');
insert into public.push_subscriptions (endpoint, p256dh, auth) values ('https://push.example/one', 'k', 'a');
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000002", "role": "authenticated"}';
insert into public.push_subscriptions (endpoint, p256dh, auth) values ('https://push.example/two', 'k', 'a');
reset role;

select vault.create_secret('https://app.example/api/send-push', 'push_url');
select vault.create_secret('s3cret', 'push_secret');
create temp view sent as
  select convert_from(body, 'utf8')::jsonb #>> '{notification,title}' as title,
    convert_from(body, 'utf8')::jsonb #>> '{notification,body}' as body,
    jsonb_array_length(convert_from(body, 'utf8')::jsonb -> 'subscriptions') as devices,
    convert_from(body, 'utf8')::jsonb #>> '{subscriptions,0,endpoint}' as device
  from net.http_request_queue;

select private.send_document_reminders('2027-06-01');
select is_empty('select * from sent', 'nothing is sent on other days');
select private.send_document_reminders('2027-05-31');
select results_eq('select title, body from sent',
  $$values ('Reisepass von Alex läuft bald ab', 'Gültig bis 31.08.2027')$$, 'three months before');
delete from net.http_request_queue;
select private.send_document_reminders('2027-08-03');
select results_eq('select title from sent',
  $$values ('Reisepass von Alex läuft bald ab')$$, 'and four weeks before');
delete from net.http_request_queue;
select private.send_document_reminders('2027-06-30');
select results_eq('select title from sent',
  $$values ('Visum läuft bald ab')$$, 'also with a name of its own and without a person');

select results_eq('select devices from sent', $$values (2)$$, 'to everyone without a linked account');
delete from net.http_request_queue;

set local role authenticated;
select lives_ok(
  $$update public.people set user_id = '00000000-0000-0000-0000-000000000002'$$,
  'a person can be linked to an account');
reset role;
select private.send_document_reminders('2027-05-31');
select results_eq('select devices, device from sent',
  $$values (1, 'https://push.example/two')$$, 'then only that person is reminded');
delete from net.http_request_queue;
insert into public.households (id, name) values ('a0000000-0000-0000-0000-000000000002', 'Other');
update private.household_members set household_id = 'a0000000-0000-0000-0000-000000000002'
where user_id = '00000000-0000-0000-0000-000000000002';
select is_empty(
  $$select id from public.people where household_id = 'a0000000-0000-0000-0000-000000000001'
    and user_id = '00000000-0000-0000-0000-000000000002'$$, 'moving away ends the link');
update public.people set user_id = '00000000-0000-0000-0000-000000000001';
delete from private.household_members where user_id = '00000000-0000-0000-0000-000000000001';
select is_empty(
  $$select id from public.people where household_id = 'a0000000-0000-0000-0000-000000000001'
    and user_id = '00000000-0000-0000-0000-000000000001'$$, 'leaving as well');
insert into private.household_members (user_id, household_id) values
  ('00000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001');

set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000001", "role": "authenticated"}';
set local role authenticated;
select lives_ok('delete from public.people', 'the person can be deleted');
select results_eq(
  $$select count(*) from public.identity_documents where person_id is null$$, $$values (2::bigint)$$,
  'the documents stay');
select throws_ok(
  $$select private.send_document_reminders('2027-05-31')$$, '42501', null, 'members cannot send reminders');

select * from finish();
rollback;
