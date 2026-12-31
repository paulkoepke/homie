-- Cooking steps, duration and nutrition of a recipe, all optional.
alter table public.recipes
  -- Ordered array of {title, text}. Always loaded and saved together with the recipe.
  add column steps jsonb not null default '[]' check (jsonb_typeof(steps) = 'array'),
  add column duration_minutes integer check (duration_minutes > 0),
  -- Per serving, calories in kcal and protein in grams.
  add column calories integer check (calories > 0),
  add column protein numeric check (protein >= 0);

-- Adds p_details with {steps, duration_minutes, calories, protein}: null keeps the current ones.
-- Calls without it, from versions of the app before this change, keep working.
drop function public.save_recipe(text, text, jsonb, uuid, text);

create function public.save_recipe(
  p_name text,
  p_description text,
  p_ingredients jsonb,
  p_id uuid default null,
  p_image_path text default null,
  p_details jsonb default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid := p_id;
begin
  if v_id is null then
    insert into public.recipes (name, description, image_path)
    values (trim(p_name), trim(p_description), nullif(p_image_path, ''))
    returning id into v_id;
  else
    update public.recipes
    set name = trim(p_name),
      description = trim(p_description),
      image_path = nullif(coalesce(p_image_path, image_path), '')
    where id = v_id;
    if not found then
      raise exception 'Recipe % not found', v_id using errcode = 'P0002';
    end if;
    delete from public.recipe_ingredients where recipe_id = v_id;
  end if;

  if p_details is not null then
    update public.recipes
    set steps = coalesce(p_details -> 'steps', '[]'),
      duration_minutes = (p_details ->> 'duration_minutes')::integer,
      calories = (p_details ->> 'calories')::integer,
      protein = (p_details ->> 'protein')::numeric
    where id = v_id;
  end if;

  insert into public.recipe_ingredients (recipe_id, ingredient_id, amount, unit, sort_order)
  select v_id,
    (item ->> 'ingredient_id')::uuid,
    (item ->> 'amount')::numeric,
    (item ->> 'unit')::public.unit,
    position
  from jsonb_array_elements(p_ingredients) with ordinality as t (item, position);

  return v_id;
end;
$$;
revoke all on function public.save_recipe(text, text, jsonb, uuid, text, jsonb) from public, anon;
grant execute on function public.save_recipe(text, text, jsonb, uuid, text, jsonb) to authenticated;
