-- Admins see who has the app open and when the others last had. Open apps report every minute.
create table private.last_seen (
  user_id uuid primary key references auth.users (id) on delete cascade,
  seen_at timestamptz not null default now()
);
alter table private.last_seen enable row level security;
revoke all on private.last_seen from public, anon, authenticated;

create function public.report_online()
returns void
language sql
security definer
set search_path = ''
as $$
  -- From auth.users, because the token of a deleted account still works for a while.
  insert into private.last_seen (user_id)
  select id from auth.users where id = (select auth.uid())
  on conflict (user_id) do update set seen_at = excluded.seen_at;
$$;
revoke all on function public.report_online() from public, anon;
grant execute on function public.report_online() to authenticated;

-- The columns of a function can only be changed by creating it again.
drop function public.admin_users();
create function public.admin_users()
returns table (
  id uuid, email text, name text, last_name text, household_id uuid, locked boolean, is_admin boolean,
  online boolean, last_seen_at timestamptz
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
      private.is_locked(u.id), a.user_id is not null,
      -- One late report does not count as offline yet.
      coalesce(s.seen_at > now() - interval '2 minutes', false),
      -- Until the first report, the last sign-in is the best that is known.
      coalesce(s.seen_at, u.last_sign_in_at)
    from auth.users u
    left join private.household_members m on m.user_id = u.id
    left join private.admins a on a.user_id = u.id
    left join private.last_seen s on s.user_id = u.id
    order by u.email;
end
$$;
revoke all on function public.admin_users() from public, anon;
grant execute on function public.admin_users() to authenticated;
