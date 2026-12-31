-- Subscriptions that are paid every month, with when they can be cancelled.
create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  name text not null check (trim(name) <> ''),
  -- Also the day of the first payment.
  start_date date not null,
  notice_count smallint not null default 1 check (notice_count between 0 and 999),
  notice_unit public.repeat_unit not null default 'month',
  -- The first term if it is longer, afterwards the subscription renews for renewal_months at a time.
  term_months smallint check (term_months between 1 and 120),
  renewal_months smallint not null default 1 check (renewal_months between 1 and 60),
  -- Set once it is cancelled.
  end_date date,
  created_at timestamptz not null default now(),
  household_id uuid not null default private.household_id()
    references public.households (id) on delete cascade,
  unique (id, household_id),
  constraint subscriptions_end check (end_date >= start_date)
);
create index subscriptions_household_id_idx on public.subscriptions (household_id);

-- The price per month from a day on. The first one also counts for the time before it.
create table public.subscription_prices (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null,
  date date not null,
  amount numeric(10, 2) not null check (amount >= 0),
  created_at timestamptz not null default now(),
  household_id uuid not null default private.household_id()
    references public.households (id) on delete cascade,
  foreign key (subscription_id, household_id)
    references public.subscriptions (id, household_id) on delete cascade
);
create index subscription_prices_subscription_id_idx on public.subscription_prices (subscription_id);
create index subscription_prices_household_id_idx on public.subscription_prices (household_id);

do $$
declare
  v_table text;
begin
  foreach v_table in array array['subscriptions', 'subscription_prices'] loop
    execute format('revoke all on public.%I from anon, authenticated', v_table);
    execute format('grant select, insert, update, delete on public.%I to authenticated', v_table);
    execute format('alter table public.%I enable row level security', v_table);
    execute format(
      'create policy "Members have full access to their household" on public.%I
        for all to authenticated
        using (household_id = (select private.household_id()))
        with check (household_id = (select private.household_id()))', v_table);
    execute format('alter publication supabase_realtime add table public.%I', v_table);
  end loop;
end
$$;
