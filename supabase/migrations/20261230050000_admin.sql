-- Admins manage accounts and households in the app. Accounts themselves are created, locked and
-- deleted by api/admin.ts, everything else happens here. Admins do not see the data of other households.

-- Added by hand in the SQL editor, see the README.
create table private.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);
alter table private.admins enable row level security;
revoke all on private.admins from public, anon, authenticated;

-- While it is set, nobody in the household can get to its data.
alter table public.households add column locked_at timestamptz;

-- A locked account cannot sign in, but its last token still works for up to an hour.
create function private.is_locked(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select banned_until > now() from auth.users where id = p_user_id), false);
$$;
revoke all on function private.is_locked(uuid) from public;

-- Null for anyone without a household, which matches no row. New: also for anyone who is locked.
create or replace function private.household_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.household_id
  from private.household_members m join public.households h on h.id = m.household_id
  where m.user_id = (select auth.uid()) and h.locked_at is null
    and not private.is_locked(m.user_id);
$$;

create function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select from private.admins where user_id = (select auth.uid()))
    and not private.is_locked((select auth.uid()));
$$;
revoke all on function private.is_admin() from public;

-- What the app shows to the signed-in user. status is "ok", "locked" or "none" (no household).
create function public.my_access()
returns table (household_id uuid, status text, is_admin boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select private.household_id(),
    case
      when private.household_id() is not null then 'ok'
      when private.is_locked((select auth.uid()))
        or exists (select from private.household_members where user_id = (select auth.uid())) then 'locked'
      else 'none'
    end,
    private.is_admin();
$$;

-- Pictures -------------------------------------------------------------------

-- They now belong to the household, not to the person who uploaded them. New ones are in a folder
-- with the id of the household. These are the ones from before, which have no folder.
create table private.old_images (
  name text primary key,
  household_id uuid not null references public.households (id) on delete cascade
);
alter table private.old_images enable row level security;
revoke all on private.old_images from public, anon, authenticated;
insert into private.old_images (name, household_id)
select o.name, m.household_id
from storage.objects o join private.household_members m on m.user_id::text = o.owner_id
where o.bucket_id = 'recipe-images';

create function private.image_household(p_name text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case when p_name like '%/%' then split_part(p_name, '/', 1)
    else (select household_id::text from private.old_images where name = p_name) end;
$$;
revoke all on function private.image_household(text) from public;
grant execute on function private.image_household(text) to authenticated;

drop policy "Members have full access to recipe images of their household" on storage.objects;
create policy "Members have full access to recipe images of their household" on storage.objects
  for all to authenticated
  using (bucket_id = 'recipe-images'
    and private.image_household(name) = (select private.household_id())::text)
  with check (bucket_id = 'recipe-images'
    and private.image_household(name) = (select private.household_id())::text);
drop function private.is_in_my_household(text);

-- Admin ----------------------------------------------------------------------

create function private.require_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'Only for admins' using errcode = '42501';
  end if;
end
$$;
revoke all on function private.require_admin() from public;

create function public.admin_users()
returns table (
  id uuid, email text, name text, household_id uuid, locked boolean, is_admin boolean,
  last_sign_in_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  return query
    select u.id, u.email::text, coalesce(trim(u.raw_user_meta_data ->> 'name'), ''), m.household_id,
      private.is_locked(u.id), a.user_id is not null, u.last_sign_in_at
    from auth.users u
    left join private.household_members m on m.user_id = u.id
    left join private.admins a on a.user_id = u.id
    order by u.email;
end
$$;

create function public.admin_households()
returns table (id uuid, name text, locked boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  return query
    select h.id, h.name, h.locked_at is not null from public.households h order by h.name, h.created_at;
end
$$;

-- Without an id, a new household is created.
create function public.admin_save_household(p_name text, p_locked boolean, p_id uuid default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := p_id;
begin
  perform private.require_admin();
  if p_locked and exists (
    select from private.admins a join private.household_members m on m.user_id = a.user_id
    where m.household_id = p_id
  ) then
    raise exception 'The household of an admin cannot be locked' using errcode = 'P0001';
  end if;

  if v_id is null then
    insert into public.households (name, locked_at)
    values (trim(p_name), case when p_locked then now() end) returning id into v_id;
  else
    update public.households
    set name = trim(p_name), locked_at = case when p_locked then coalesce(locked_at, now()) end
    where id = v_id;
    if not found then
      raise exception 'Household % not found', v_id using errcode = 'P0002';
    end if;
  end if;
  -- No more notifications. Devices sign up again when the app is opened after unlocking.
  if p_locked then delete from public.push_subscriptions where household_id = v_id; end if;
  return v_id;
end
$$;

-- Deletes all data of a household and returns the names of its pictures, which only the storage
-- API can delete. The accounts stay, without a household.
create function public.admin_delete_household(p_id uuid, p_name text)
returns setof text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_images text[];
begin
  perform private.require_admin();
  select array_agg(name) into v_images from storage.objects
  where bucket_id = 'recipe-images' and private.image_household(name) = p_id::text;

  delete from public.households where id = p_id and name = p_name and locked_at is not null;
  if not found then
    raise exception 'Only a locked household can be deleted, by its name' using errcode = 'P0001';
  end if;
  return query select unnest(v_images);
end
$$;

-- Null takes the user out of the household.
create function public.admin_assign_user(p_user_id uuid, p_household_id uuid default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  -- They belong to the old household. The app signs the device up again when it is opened.
  delete from public.push_subscriptions
  where user_id = p_user_id and household_id is distinct from p_household_id;
  if p_household_id is null then
    delete from private.household_members where user_id = p_user_id;
  else
    insert into private.household_members (user_id, household_id) values (p_user_id, p_household_id)
    on conflict (user_id) do update set household_id = excluded.household_id;
  end if;
end
$$;

do $$
declare
  v_function regprocedure;
begin
  for v_function in
    select oid::regprocedure from pg_proc
    where pronamespace = 'public'::regnamespace and (proname like 'admin\_%' or proname = 'my_access')
  loop
    execute format('revoke all on function %s from public, anon', v_function);
    execute format('grant execute on function %s to authenticated', v_function);
  end loop;
end
$$;
