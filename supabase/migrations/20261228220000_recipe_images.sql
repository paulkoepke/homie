-- One optional picture per recipe, stored in a private bucket.
alter table public.recipes add column image_path text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('recipe-images', 'recipe-images', false, 2097152, array['image/jpeg']);

create policy "Household members have full access to recipe images" on storage.objects
  for all to authenticated
  using (bucket_id = 'recipe-images' and (select private.is_household_member()))
  with check (bucket_id = 'recipe-images' and (select private.is_household_member()));

-- Adds p_image_path: null keeps the current picture, an empty string removes it.
-- Calls without it, from versions of the app before this change, keep working.
drop function public.save_recipe(text, text, jsonb, uuid);

create function public.save_recipe(
  p_name text,
  p_description text,
  p_ingredients jsonb,
  p_id uuid default null,
  p_image_path text default null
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
revoke all on function public.save_recipe(text, text, jsonb, uuid, text) from public, anon;
grant execute on function public.save_recipe(text, text, jsonb, uuid, text) to authenticated;
