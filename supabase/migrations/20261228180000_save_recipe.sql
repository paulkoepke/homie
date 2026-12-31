-- Creates or updates a recipe together with its ingredients in one transaction.
-- p_ingredients is an ordered array of {ingredient_id, amount, unit}.
create function public.save_recipe(
  p_name text,
  p_description text,
  p_ingredients jsonb,
  p_id uuid default null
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
    insert into public.recipes (name, description)
    values (trim(p_name), trim(p_description))
    returning id into v_id;
  else
    update public.recipes
    set name = trim(p_name), description = trim(p_description)
    where id = v_id;
    if not found then
      raise exception 'Recipe % not found', v_id using errcode = 'P0002';
    end if;
    delete from public.recipe_ingredients where recipe_id = v_id;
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
revoke all on function public.save_recipe(text, text, jsonb, uuid) from public, anon;
grant execute on function public.save_recipe(text, text, jsonb, uuid) to authenticated;
