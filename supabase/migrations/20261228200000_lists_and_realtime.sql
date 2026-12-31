-- Assigns a section to a list item and remembers it: the ingredient catalog is
-- updated, or extended for a free item, so the next time it is sorted right away.
create function public.set_item_category(p_item_id uuid, p_category_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_item public.list_items;
  v_ingredient_id uuid;
begin
  select * into v_item from public.list_items where id = p_item_id;
  if not found then
    raise exception 'List item % not found', p_item_id using errcode = 'P0002';
  end if;

  if v_item.ingredient_id is null then
    insert into public.ingredients (name, category_id)
    values (trim(v_item.name), p_category_id)
    on conflict (lower(trim(name))) do update set category_id = excluded.category_id
    returning id into v_ingredient_id;
  else
    v_ingredient_id := v_item.ingredient_id;
    update public.ingredients set category_id = p_category_id where id = v_ingredient_id;
  end if;

  update public.list_items
  set ingredient_id = v_ingredient_id, category_id = p_category_id
  where list = v_item.list
    and (
      ingredient_id = v_ingredient_id
      or (ingredient_id is null and lower(trim(name)) = lower(trim(v_item.name)))
    );
end;
$$;
revoke all on function public.set_item_category(uuid, uuid) from public, anon;
grant execute on function public.set_item_category(uuid, uuid) to authenticated;

-- Stores the given order of sections. Sections that are not named keep theirs.
create function public.reorder_categories(p_ids uuid[])
returns void
language sql
security invoker
set search_path = ''
as $$
  update public.categories c
  set sort_order = t.position * 10
  from unnest(p_ids) with ordinality as t (id, position)
  where c.id = t.id;
$$;
revoke all on function public.reorder_categories(uuid[]) from public, anon;
grant execute on function public.reorder_categories(uuid[]) to authenticated;

-- Live updates on the other phone. Row level security applies here as well.
alter publication supabase_realtime add table
  public.categories, public.ingredients, public.recipes,
  public.recipe_ingredients, public.meal_plan, public.list_items;
