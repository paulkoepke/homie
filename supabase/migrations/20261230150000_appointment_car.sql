-- Several cars: an inspection belongs to one of them. It stays when the car is deleted.
alter table public.cars add unique (id, household_id);
alter table public.appointments
  add column car_id uuid,
  add constraint appointments_car_id_fkey foreign key (car_id, household_id)
    references public.cars (id, household_id) on delete set null (car_id);
create index appointments_car_id_idx on public.appointments (car_id);

-- So far, the app only showed the oldest car, so all inspections are for that one.
update public.appointments a
set car_id = (
  select c.id from public.cars c where c.household_id = a.household_id order by c.created_at limit 1)
where a.category = 'inspection';
