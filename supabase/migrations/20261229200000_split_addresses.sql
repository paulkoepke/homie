-- Addresses of the home and of contacts get a column for each part.
do $$
declare
  v_table text;
  -- "Am Markt 1a", then "12345 Berlin" after a line break or comma.
  v_pattern constant text := '^\s*([^\n]*?)\s+(\d+\s*[[:alpha:]]?(?:\s*[-/]\s*\d+\s*[[:alpha:]]?)?)\s*[\n,]\s*(\d{5})\s+([^\n]+?)\s*$';
begin
  foreach v_table in array array['homes', 'contacts'] loop
    execute format(
      'alter table public.%I
        add column street text not null default '''',
        add column house_number text not null default '''',
        add column postal_code text not null default '''',
        add column city text not null default ''''', v_table);
    execute format(
      'update public.%I t
       set street = m.parts[1], house_number = m.parts[2], postal_code = m.parts[3], city = m.parts[4]
       from (select id, regexp_match(replace(address, chr(13), ''''), $1) as parts from public.%1$I) m
       where m.id = t.id and m.parts is not null', v_table) using v_pattern;
    -- Anything else stays readable in one field instead of being lost.
    execute format(
      'update public.%I set street = regexp_replace(trim(address), ''\s*\n\s*'', '', '', ''g'')
       where street = '''' and trim(address) <> ''''', v_table);
    execute format('alter table public.%I drop column address', v_table);
  end loop;
end
$$;
grant update (street, house_number, postal_code, city) on public.homes to authenticated;
