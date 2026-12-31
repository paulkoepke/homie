-- The car of the household. Inspections are appointments of that category.
create table public.cars (
  id uuid primary key default gen_random_uuid(),
  name text not null check (trim(name) <> ''),
  license_plate text not null default '',
  -- Vehicle identification number (FIN).
  vin text not null default '',
  -- Manufacturer and type key (HSN/TSN), asked for by insurers.
  type_key text not null default '',
  first_registration date,
  purchase_date date,
  mileage integer check (mileage >= 0),
  fuel text not null default '',
  engine_oil text not null default '',
  tire_size text not null default '',
  tire_pressure text not null default '',
  insurer text not null default '',
  insurance_number text not null default '',
  -- Euros per year.
  insurance_cost numeric(8, 2) check (insurance_cost >= 0),
  breakdown_phone text not null default '',
  note text not null default '',
  created_at timestamptz not null default now()
);

revoke all on public.cars from anon, authenticated;
grant select, insert, update, delete on public.cars to authenticated;

alter table public.cars enable row level security;

create policy "Household members have full access" on public.cars
  for all to authenticated
  using ((select private.is_household_member()))
  with check ((select private.is_household_member()));

alter publication supabase_realtime add table public.cars;
