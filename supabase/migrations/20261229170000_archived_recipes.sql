-- Deleting a recipe also deletes its days in the meal plan. An archived one can no longer be
-- chosen, but keeps them. Null while it is in use.
alter table public.recipes add column archived_at timestamptz;
