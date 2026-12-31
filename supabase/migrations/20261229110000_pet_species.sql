create type public.pet_species as enum ('dog', 'cat', 'rabbit');

-- Null until someone chooses it.
alter table public.pets add column species public.pet_species;
