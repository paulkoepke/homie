-- Shopping lists, set_item_category(), reorder_categories() and realtime.
begin;
create extension if not exists pgtap with schema extensions;
select plan(21);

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

insert into public.list_items (id, list, name, category_id)
select v.id::uuid, c.list, v.name, c.id
from (values
  ('40000000-0000-0000-0000-000000000001', 'Pgtap Kerzen'),
  ('40000000-0000-0000-0000-000000000002', 'pgtap kerzen'),
  ('40000000-0000-0000-0000-000000000003', 'Pgtap Batterien')
) as v (id, name)
join public.categories c on c.list = 'supermarket' and c.is_fallback;

create function pg_temp.category(p_list text, p_name text) returns uuid
language sql security definer as $$
  select id from public.categories where list::text = p_list and name = p_name
$$;

select is(
  (select count(*) from pg_publication_tables
   where pubname = 'supabase_realtime' and schemaname = 'public'),
  (select count(*) from pg_tables where schemaname = 'public' and tablename not in ('push_subscriptions', 'households')),
  'all tables the app shows send live updates');

set local role anon;
select throws_ok($$select public.reorder_categories('{}')$$, '42501', null, 'anon cannot reorder');
select throws_ok(
  $$select public.set_item_category('40000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000001')$$,
  '42501', null, 'anon cannot set a section');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000002", "role": "authenticated"}';
select throws_ok(
  $$select public.set_item_category('40000000-0000-0000-0000-000000000001', pg_temp.category('supermarket', 'Haushalt'))$$,
  'P0002', null, 'a stranger cannot set a section');

set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000001", "role": "authenticated"}';
select lives_ok(
  $$select public.set_item_category('40000000-0000-0000-0000-000000000001', pg_temp.category('supermarket', 'Haushalt'))$$,
  'a member can set the section of a free item');
select is(
  (select category_id from public.ingredients where name = 'Pgtap Kerzen'),
  pg_temp.category('supermarket', 'Haushalt'), 'the section is remembered in the catalog');
select is(
  (select count(distinct ingredient_id) from public.list_items
   where lower(name) = 'pgtap kerzen' and category_id = pg_temp.category('supermarket', 'Haushalt')),
  1::bigint, 'items with the same name move along');
select is(
  (select category_id from public.list_items where name = 'Pgtap Batterien'),
  pg_temp.category('supermarket', 'Sonstiges'), 'other items stay');
select throws_ok(
  $$select public.set_item_category('40000000-0000-0000-0000-000000000001', pg_temp.category('drugstore', 'Haare'))$$,
  '23503', null, 'a section of another kind of list is rejected');

select lives_ok(
  $$select public.reorder_categories(array[pg_temp.category('drugstore', 'Zähne'), pg_temp.category('drugstore', 'Haare')])$$,
  'a member can reorder');
select ok(
  (select a.sort_order < b.sort_order from public.categories a, public.categories b
   where a.id = pg_temp.category('drugstore', 'Zähne') and b.id = pg_temp.category('drugstore', 'Haare')),
  'the new order is stored');

-- Shopping lists
select is(
  (select count(*) from public.list_items i join public.shopping_lists l on l.id = i.list_id
   where l.name = 'Supermarkt'),
  3::bigint, 'items without a list go to the default one of their kind');
select lives_ok(
  $$insert into public.shopping_lists (id, name, kind) values
    ('60000000-0000-0000-0000-000000000001', 'Party', 'supermarket')$$,
  'a member can add a second list of a kind');
select lives_ok(
  $$insert into public.list_items (list_id, list, name, category_id)
    select '60000000-0000-0000-0000-000000000001', list, 'Pgtap Chips', id
    from public.categories where list = 'supermarket' and is_fallback$$,
  'it can be filled');
select throws_ok(
  $$insert into public.list_items (list_id, list, name, category_id)
    select '60000000-0000-0000-0000-000000000001', list, 'x', id
    from public.categories where list = 'drugstore' and is_fallback$$,
  '23503', null, 'but not with sections of another kind');
select throws_ok($$update public.shopping_lists set kind = 'other'$$, '42501', null, 'the kind is fixed');
select throws_ok($$insert into public.shopping_lists (name, kind, is_default) values ('x', 'other', true)$$, '42501', null, 'default lists cannot be added');
select is_empty($$update public.shopping_lists set name = 'x' where is_default returning id$$, 'or renamed');
select is_empty('delete from public.shopping_lists where is_default returning id', 'or deleted');
select isnt_empty('delete from public.shopping_lists where not is_default returning id', 'other lists can be deleted');
select results_eq(
  $$select (select count(*) from public.list_items), pg_temp.category('supermarket', 'Haushalt') is not null$$,
  $$values (3::bigint, true)$$, 'their items go too, the sections stay');

select * from finish();
rollback;
