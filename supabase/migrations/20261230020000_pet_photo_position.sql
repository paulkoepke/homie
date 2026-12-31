-- Which part of the photo shows when it does not fit the frame: 0 is the top or left edge, 100 the bottom or right.
alter table public.pets
  add column image_position smallint not null default 50 check (image_position between 0 and 100);
