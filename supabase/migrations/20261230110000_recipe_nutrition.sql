-- The whole nutrition table of a recipe card, kept for later and not shown in the app:
-- {portion_g, per_100g: {...}, per_portion: {...}}, each column with kj, kcal, fat,
-- saturated_fat, carbs, sugar, protein and salt, energy in kJ and kcal, the rest in grams.
alter table public.recipes add column nutrition jsonb check (jsonb_typeof(nutrition) = 'object');
