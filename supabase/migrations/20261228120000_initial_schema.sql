-- Initial schema: categories, ingredients, recipes, meal plan and shopping lists.
-- Access is limited to household members, see private.is_household_member().

-- Access control -------------------------------------------------------------

-- The private schema is not exposed through the Data API.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- Members are added by hand in the SQL editor. An account alone gives no access,
-- even if sign-ups were enabled by mistake.
create table private.household_members (
  user_id uuid primary key references auth.users (id) on delete cascade
);
alter table private.household_members enable row level security;
revoke all on private.household_members from public, anon, authenticated;

create function private.is_household_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from private.household_members where user_id = (select auth.uid())
  );
$$;
revoke all on function private.is_household_member() from public;
grant execute on function private.is_household_member() to authenticated;

-- Types ----------------------------------------------------------------------

create type public.shopping_list as enum ('supermarket', 'drugstore');

create type public.unit as enum (
  'g', 'kg', 'ml', 'l',
  'piece', 'pack', 'can', 'jar', 'bunch', 'clove', 'slice',
  'tbsp', 'tsp', 'pinch'
);

-- Tables ---------------------------------------------------------------------

-- Store sections. sort_order follows the typical walk through the store.
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  list public.shopping_list not null,
  name text not null check (trim(name) <> ''),
  sort_order integer not null,
  -- Section for items without a known one. Exactly one per list, not deletable.
  is_fallback boolean not null default false,
  unique (list, name),
  -- Target of the composite foreign key in list_items.
  unique (id, list)
);
create unique index categories_one_fallback_per_list
  on public.categories (list) where is_fallback;

create table public.ingredients (
  id uuid primary key default gen_random_uuid(),
  name text not null check (trim(name) <> ''),
  category_id uuid not null references public.categories (id) on delete restrict,
  default_unit public.unit,
  -- Pantry staples such as salt are deselected when a meal is added to a list.
  is_pantry boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index ingredients_name_unique on public.ingredients (lower(trim(name)));
create index ingredients_category_id_idx on public.ingredients (category_id);

create table public.recipes (
  id uuid primary key default gen_random_uuid(),
  name text not null check (trim(name) <> ''),
  description text not null default '',
  created_at timestamptz not null default now()
);

-- Amounts are for two servings.
create table public.recipe_ingredients (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  ingredient_id uuid not null references public.ingredients (id) on delete restrict,
  amount numeric check (amount > 0),
  unit public.unit,
  sort_order integer not null default 0,
  unique (recipe_id, ingredient_id),
  check (unit is null or amount is not null)
);
create index recipe_ingredients_ingredient_id_idx
  on public.recipe_ingredients (ingredient_id);

-- One meal per day.
create table public.meal_plan (
  id uuid primary key default gen_random_uuid(),
  date date not null unique,
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index meal_plan_recipe_id_idx on public.meal_plan (recipe_id);

-- One row per source: the same ingredient from two meals gives two rows, which
-- the app shows as one. name and category_id are copied so that an item
-- survives changes to the ingredient catalog.
create table public.list_items (
  id uuid primary key default gen_random_uuid(),
  list public.shopping_list not null,
  name text not null check (trim(name) <> ''),
  ingredient_id uuid references public.ingredients (id) on delete set null,
  category_id uuid not null,
  amount numeric check (amount > 0),
  unit public.unit,
  -- Null while the item is still open.
  checked_at timestamptz,
  -- Both are null for items added by hand. recipe_id is kept separately because
  -- the meal of a day can be replaced after its items were added.
  meal_plan_id uuid references public.meal_plan (id) on delete set null,
  recipe_id uuid references public.recipes (id) on delete set null,
  created_at timestamptz not null default now(),
  check (unit is null or amount is not null),
  -- The section must belong to the same list as the item.
  foreign key (category_id, list)
    references public.categories (id, list) on delete restrict
);
create index list_items_category_id_idx on public.list_items (category_id, list);
create index list_items_ingredient_id_idx on public.list_items (ingredient_id);
create index list_items_meal_plan_id_idx on public.list_items (meal_plan_id);
create index list_items_recipe_id_idx on public.list_items (recipe_id);

-- Grants and row level security ----------------------------------------------

revoke all on
  public.categories, public.ingredients, public.recipes,
  public.recipe_ingredients, public.meal_plan, public.list_items
from anon, authenticated;

grant select, insert, update, delete on
  public.ingredients, public.recipes, public.recipe_ingredients,
  public.meal_plan, public.list_items
to authenticated;

-- list and is_fallback are fixed once a category exists.
grant select, insert, delete on public.categories to authenticated;
grant update (name, sort_order) on public.categories to authenticated;

alter table public.categories enable row level security;
alter table public.ingredients enable row level security;
alter table public.recipes enable row level security;
alter table public.recipe_ingredients enable row level security;
alter table public.meal_plan enable row level security;
alter table public.list_items enable row level security;

create policy "Household members have full access" on public.ingredients
  for all to authenticated
  using ((select private.is_household_member()))
  with check ((select private.is_household_member()));

create policy "Household members have full access" on public.recipes
  for all to authenticated
  using ((select private.is_household_member()))
  with check ((select private.is_household_member()));

create policy "Household members have full access" on public.recipe_ingredients
  for all to authenticated
  using ((select private.is_household_member()))
  with check ((select private.is_household_member()));

create policy "Household members have full access" on public.meal_plan
  for all to authenticated
  using ((select private.is_household_member()))
  with check ((select private.is_household_member()));

create policy "Household members have full access" on public.list_items
  for all to authenticated
  using ((select private.is_household_member()))
  with check ((select private.is_household_member()));

create policy "Household members can read" on public.categories
  for select to authenticated
  using ((select private.is_household_member()));

create policy "Household members can insert" on public.categories
  for insert to authenticated
  with check ((select private.is_household_member()));

create policy "Household members can update" on public.categories
  for update to authenticated
  using ((select private.is_household_member()))
  with check ((select private.is_household_member()));

create policy "Household members can delete all but the fallback" on public.categories
  for delete to authenticated
  using ((select private.is_household_member()) and not is_fallback);
