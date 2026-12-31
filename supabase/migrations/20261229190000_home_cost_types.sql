-- Households choose their own kinds of costs, and the home knows how many people share them.
alter table public.homes
  add column residents int not null default 1 check (residents between 1 and 99);
update public.homes h set residents = greatest(1, (
  select count(*) from private.household_members m where m.household_id = h.household_id));
grant update (residents) on public.homes to authenticated;

create table public.home_cost_types (
  id uuid primary key default gen_random_uuid(),
  home_id uuid not null,
  name text not null check (trim(name) <> ''),
  -- Off for costs that are part of another one, like water in the service charges.
  in_total boolean not null default true,
  created_at timestamptz not null default now(),
  household_id uuid not null default private.household_id()
    references public.households (id) on delete cascade,
  unique (id, household_id),
  foreign key (home_id, household_id) references public.homes (id, household_id) on delete cascade
);
create index home_cost_types_home_id_idx on public.home_cost_types (home_id);

revoke all on public.home_cost_types from anon, authenticated;
grant select, insert, delete, update (name, in_total) on public.home_cost_types to authenticated;
alter table public.home_cost_types enable row level security;
create policy "Members have full access to their household" on public.home_cost_types
  for all to authenticated
  using (household_id = (select private.household_id()))
  with check (household_id = (select private.household_id()));
alter publication supabase_realtime add table public.home_cost_types;

-- The warm rent becomes the service charges, which is what it adds to the cold rent of that time.
update public.home_costs w set amount = greatest(0, w.amount - (
  select c.amount from public.home_costs c
  where c.home_id = w.home_id and c.category = 'cold_rent'
  -- The latest one up to that day, otherwise the first one after it.
  order by c.date <= w.date desc, abs(c.date - w.date), c.created_at desc
  limit 1))
where w.category = 'warm_rent' and exists (
  select from public.home_costs c where c.home_id = w.home_id and c.category = 'cold_rent');

-- The fixed categories that were in use become the first kinds, in their old order.
insert into public.home_cost_types (home_id, household_id, name, created_at)
select c.home_id, c.household_id, v.name, now() + v.position * interval '1 millisecond'
from (select distinct home_id, household_id, category from public.home_costs) c
join (values
  ('cold_rent', 'Kaltmiete', 1), ('warm_rent', 'Nebenkosten', 2), ('electricity', 'Strom', 3),
  ('heating', 'Heizen', 4), ('water', 'Wasser', 5), ('internet', 'Internet', 6)
) as v (category, name, position) on v.category = c.category::text;

alter table public.home_costs add column type_id uuid;
update public.home_costs c set type_id = t.id
from public.home_cost_types t
where t.home_id = c.home_id and t.name = case c.category
  when 'cold_rent' then 'Kaltmiete' when 'warm_rent' then 'Nebenkosten' when 'electricity' then 'Strom'
  when 'heating' then 'Heizen' when 'water' then 'Wasser' when 'internet' then 'Internet' end;
alter table public.home_costs
  alter column type_id set not null,
  add constraint home_costs_type_id_fkey foreign key (type_id, household_id)
    references public.home_cost_types (id, household_id) on delete cascade,
  drop column home_id,
  drop column category;
create index home_costs_type_id_idx on public.home_costs (type_id);
drop type public.home_cost_category;
