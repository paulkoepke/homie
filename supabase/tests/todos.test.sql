-- Todo lists: access, constraints and delete behavior.
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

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
insert into public.todo_lists (id, name) values ('50000000-0000-0000-0000-000000000001', 'Garten');
insert into public.todos (list_id, title) values ('50000000-0000-0000-0000-000000000001', 'Rasen mähen');

set local role anon;
select throws_ok('select * from public.todo_lists', '42501', null, 'anon cannot read todo lists');
select throws_ok('select * from public.todos', '42501', null, 'anon cannot read todos');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000002", "role": "authenticated"}';
select is_empty('select * from public.todo_lists', 'a stranger sees no todo lists');
select is_empty('select * from public.todos', 'a stranger sees no todos');
select throws_ok($$insert into public.todo_lists (name) values ('x')$$, '42501', null, 'a stranger cannot add a list');
select throws_ok(
  $$insert into public.todos (list_id, title) values ('50000000-0000-0000-0000-000000000001', 'x')$$,
  '42501', null, 'a stranger cannot add a todo');

set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000001", "role": "authenticated"}';
select lives_ok(
  $$insert into public.todos (list_id, title) values ('50000000-0000-0000-0000-000000000001', 'Hecke schneiden')$$,
  'a member can add a todo');
select isnt_empty('update public.todos set done_at = now() returning id', 'a member can complete a todo');
select throws_ok($$insert into public.todo_lists (name) values (' ')$$, '23514', null, 'list names cannot be blank');
select throws_ok(
  $$insert into public.todos (list_id, title) values ('50000000-0000-0000-0000-000000000001', ' ')$$,
  '23514', null, 'todo titles cannot be blank');
select lives_ok(
  $$update public.todos set due_date = '2027-01-31', repeat_every = 1, repeat_unit = 'month', repeat_start = '2027-01-31'$$,
  'todos can repeat');
select throws_ok('update public.todos set repeat_unit = null', '23514', null, 'a rhythm has to be complete');
select throws_ok('update public.todos set due_date = null', '23514', null, 'and needs a date');
select throws_ok(
  $$update public.todos set due_date = null, repeat_every = null, repeat_unit = null, repeat_start = null, due_time = '10:00'$$,
  '23514', null, 'so does a time');
select isnt_empty('delete from public.todo_lists returning id', 'a member can delete a list');
select is_empty('select * from public.todos', 'deleting a list removes its todos');

select * from finish();
rollback;
