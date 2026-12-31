-- One optional photo per pet, in the same bucket as the pictures of recipes.
alter table public.pets add column image_path text;
