-- What is needed when a pet is lost, travels or is ill: chip, EU pet passport and the vet.
alter table public.pets
  add column chip_number text not null default '' check (chip_number ~ '^([0-9]{15})?$'),
  add column chip_date date,
  -- Where it sits, like the left side of the neck.
  add column chip_location text not null default '' check (char_length(chip_location) <= 100),
  add column passport_number text not null default '' check (char_length(passport_number) <= 30),
  -- The pet stays when the contact is deleted.
  add column vet_id uuid,
  add constraint pets_vet_id_household_id_fkey foreign key (vet_id, household_id)
    references public.contacts (id, household_id) on delete set null (vet_id);
create index pets_vet_id_idx on public.pets (vet_id);
