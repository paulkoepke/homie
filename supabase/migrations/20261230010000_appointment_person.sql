-- An appointment can belong to one person, whose color it gets. It stays when the person is deleted.
alter table public.appointments
  add column person_id uuid,
  add constraint appointments_person_id_fkey foreign key (person_id, household_id)
    references public.people (id, household_id) on delete set null (person_id);
create index appointments_person_id_idx on public.appointments (person_id);
