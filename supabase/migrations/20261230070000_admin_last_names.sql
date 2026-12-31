-- Admins also see and change last names. The columns of a function can only be changed by creating it again.
drop function public.admin_users();
create function public.admin_users()
returns table (
  id uuid, email text, name text, last_name text, household_id uuid, locked boolean, is_admin boolean,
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
    select u.id, u.email::text, coalesce(trim(u.raw_user_meta_data ->> 'name'), ''),
      coalesce(trim(u.raw_user_meta_data ->> 'last_name'), ''), m.household_id,
      private.is_locked(u.id), a.user_id is not null, u.last_sign_in_at
    from auth.users u
    left join private.household_members m on m.user_id = u.id
    left join private.admins a on a.user_id = u.id
    order by u.email;
end
$$;
revoke all on function public.admin_users() from public, anon;
grant execute on function public.admin_users() to authenticated;
