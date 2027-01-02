-- Whoever is assigned to a household is also one of its people, linked to the account.
create function private.link_person() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_name text;
  v_matches uuid[];
begin
  if exists (
    select from public.people where household_id = new.household_id and user_id = new.user_id
  ) then
    return null;
  end if;

  select coalesce(nullif(trim(raw_user_meta_data ->> 'name'), ''),
    nullif(split_part(email, '@', 1), ''), 'Person')
  into v_name from auth.users where id = new.user_id;

  -- Someone may have added the person before, or the account was in the household earlier.
  select array_agg(id) into v_matches from public.people
  where household_id = new.household_id and user_id is null and lower(trim(name)) = lower(v_name);

  if cardinality(v_matches) = 1 then
    update public.people set user_id = new.user_id where id = v_matches[1];
  else
    insert into public.people (household_id, user_id, name, color)
    select new.household_id, new.user_id, v_name, c.color
    from unnest(enum_range(null::public.person_color)) with ordinality as c (color, position)
    -- The first color that the fewest others have.
    order by (select count(*) from public.people p
      where p.household_id = new.household_id and p.color = c.color), c.position
    limit 1;
  end if;
  return null;
end
$$;
revoke all on function private.link_person() from public, anon, authenticated;
create trigger link_person_on_insert after insert on private.household_members
  for each row execute function private.link_person();
create trigger link_person_on_move after update of household_id on private.household_members
  for each row when (old.household_id <> new.household_id) execute function private.link_person();
