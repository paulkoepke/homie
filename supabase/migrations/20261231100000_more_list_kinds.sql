-- Hardware stores, and lists without sections. On its own, because new values cannot be used in the
-- migration that adds them.
alter type public.shopping_list add value 'hardware_store';
alter type public.shopping_list add value 'other';
