-- Recipe pictures: access to the bucket and the image path.
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000001', 'member@pgtap.example'),
  ('00000000-0000-0000-0000-000000000002', 'stranger@pgtap.example');
-- Start empty, rolled back at the end.
delete from public.households;
insert into public.households (id, name) values ('a0000000-0000-0000-0000-000000000001', 'Pgtap');
insert into private.household_members (user_id, household_id)
  values ('00000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001');
-- Also counts for the inserts below, which are not limited by any policy.
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000001"}';

select is(
  (select public from storage.buckets where id = 'recipe-images'), false, 'the bucket is private');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000001", "role": "authenticated"}';
select lives_ok(
  $$insert into storage.objects (bucket_id, name, owner_id)
    values ('recipe-images', 'a0000000-0000-0000-0000-000000000001/pgtap.jpg', '00000000-0000-0000-0000-000000000001')$$,
  'a member can upload');
select isnt_empty($$select * from storage.objects where name like '%/pgtap.jpg'$$, 'a member can read');

set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000002", "role": "authenticated"}';
select throws_ok(
  $$insert into storage.objects (bucket_id, name, owner_id)
    values ('recipe-images', 'a0000000-0000-0000-0000-000000000001/pgtap-2.jpg', '00000000-0000-0000-0000-000000000002')$$,
  '42501', null, 'a stranger cannot upload');
select is_empty('select * from storage.objects', 'a stranger sees no files');

set local role anon;
select is_empty('select * from storage.objects', 'anon sees no files');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000001", "role": "authenticated"}';
select public.save_recipe('Pgtap', '', '[]', null, 'a.jpg');
select public.save_recipe('Pgtap 2', '', '[]', (select id from public.recipes where name = 'Pgtap'));
select is(
  (select image_path from public.recipes where name = 'Pgtap 2'), 'a.jpg',
  'saving without a path keeps the picture');
select public.save_recipe('Pgtap 2', '', '[]', (select id from public.recipes where name = 'Pgtap 2'), 'b.jpg');
select is(
  (select image_path from public.recipes where name = 'Pgtap 2'), 'b.jpg', 'the picture can be replaced');
select public.save_recipe('Pgtap 2', '', '[]', (select id from public.recipes where name = 'Pgtap 2'), '');
select is(
  (select image_path from public.recipes where name = 'Pgtap 2'), null, 'the picture can be removed');

select * from finish();
rollback;
