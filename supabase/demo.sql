-- An invented household for screenshots, loaded by "npm run db:reset". Only for the local database.
-- Sign in with max.mustermann@example.com or erika.mustermann@example.com and the password demo1234.
-- The pictures are public domain (CC0) and in supabase/seed/recipe-images/.
-- All dates are relative to today. Run the file again to refresh them, it replaces the household:
--   docker exec -i supabase_db_homie psql -U postgres -v ON_ERROR_STOP=1 -1 < supabase/demo.sql

delete from public.households where id = 'de300000-0000-4000-8000-000000000000';
delete from auth.users where id in ('de300000-0000-4000-8000-000000000001', 'de300000-0000-4000-8000-000000000002');

do $demo$
declare
  h constant uuid := 'de300000-0000-4000-8000-000000000000';
  u_max constant uuid := 'de300000-0000-4000-8000-000000000001';
  u_erika constant uuid := 'de300000-0000-4000-8000-000000000002';
  today constant date := (now() at time zone 'Europe/Berlin')::date;
  monday constant date := date_trunc('week', today)::date;
  y constant integer := extract(year from today);
  p_max uuid := gen_random_uuid();
  p_erika uuid := gen_random_uuid();
  v_home uuid;
  v_id uuid;
  v_car uuid;
  v_pet uuid;
  v_trip uuid;
  v_oma uuid;
  m_max uuid := gen_random_uuid();
  m_erika uuid := gen_random_uuid();
  m_jonas uuid := gen_random_uuid();
  m_lena uuid := gen_random_uuid();
  r record;
  i record;
begin
  -- Accounts
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change, email_change_token_new)
  select '00000000-0000-0000-0000-000000000000', v.id, 'authenticated', 'authenticated', v.email,
    extensions.crypt('demo1234', extensions.gen_salt('bf')), now(),
    '{"provider": "email", "providers": ["email"]}',
    jsonb_build_object('name', v.name, 'last_name', 'Mustermann'), now(), now(), '', '', '', ''
  from (values (u_max, 'max.mustermann@example.com', 'Max'),
               (u_erika, 'erika.mustermann@example.com', 'Erika')) as v (id, email, name);
  insert into auth.identities (id, provider_id, user_id, identity_data, provider, created_at, updated_at)
  select gen_random_uuid(), id::text, id,
    jsonb_build_object('sub', id, 'email', email, 'email_verified', true), 'email', now(), now()
  from auth.users where id in (u_max, u_erika);

  -- Triggers add the home, the lists, the sections and the ingredients.
  insert into public.households (id, name) values (h, 'Familie Mustermann');
  insert into private.household_members (user_id, household_id) values (u_max, h), (u_erika, h);
  insert into private.admins (user_id) values (u_max);
  -- Instead of the ones added with the accounts, for the known ids.
  delete from public.people where household_id = h;
  insert into public.people (id, household_id, name, color, user_id) values
    (p_max, h, 'Max', 'blue', u_max), (p_erika, h, 'Erika', 'orange', u_erika);

  -- Home and its monthly costs, with an earlier amount each
  update public.homes set residents = 2, street = 'Heidestraße', house_number = '17',
    postal_code = '51147', city = 'Köln', state = 'NW'
  where household_id = h returning id into v_home;
  for r in select * from (values
    ('Miete', 980, 1020), ('Strom', 74, 68), ('Heizung', 95, 88), ('Internet', 39.99, 39.99)
  ) as v (name, before, now) loop
    insert into public.home_cost_types (household_id, home_id, name) values (h, v_home, r.name)
    returning id into v_id;
    insert into public.home_costs (household_id, type_id, date, amount) values
      (h, v_id, today - 500, r.before), (h, v_id, today - 120, r.now);
  end loop;

  -- Recipes: every ingredient is "name|amount|unit", every step "title|text"
  for r in select * from (values
    ('Spaghetti Bolognese', 'spaghetti', 'Der Klassiker mit viel Parmesan', 40, 720, 38,
      array['Spaghetti|250|g', 'Hackfleisch|300|g', 'Zwiebeln|1|piece', 'Knoblauch|2|clove', 'Karotten|1|piece', 'Gehackte Tomaten|1|can', 'Tomatenmark|2|tbsp', 'Parmesan|40|g'],
      array['Gemüse anbraten|Zwiebel, Knoblauch und Karotte fein würfeln und in Olivenöl glasig dünsten.', 'Soße kochen|Hackfleisch krümelig braten, Tomatenmark kurz mitrösten, Tomaten zugeben und 25 Minuten köcheln lassen.', 'Anrichten|Spaghetti bissfest kochen, mit der Soße mischen und mit Parmesan bestreuen.']),
    ('Rotes Linsencurry', 'curry', 'Cremig mit Kokosmilch', 30, 560, 22,
      array['Rote Linsen|200|g', 'Kokosmilch|1|can', 'Zwiebeln|1|piece', 'Ingwer|1|piece', 'Paprika|1|piece', 'Reis|150|g', 'Currypulver|2|tsp', 'Limetten|1|piece'],
      array['Vorbereiten|Reis aufsetzen. Zwiebel, Ingwer und Paprika klein schneiden.', 'Curry kochen|Gemüse mit Currypulver anbraten, Linsen, Kokosmilch und 200 ml Wasser zugeben und 15 Minuten köcheln.', 'Abschmecken|Mit Limettensaft und Salz abschmecken und mit dem Reis servieren.']),
    ('Ofenlachs mit Brokkoli', 'salmon', 'Alles von einem Blech', 35, 610, 42,
      array['Lachs|300|g', 'Brokkoli|1|piece', 'Kartoffeln|500|g', 'Zitronen|1|piece', 'Olivenöl|2|tbsp'],
      array['Kartoffeln vorbacken|Kartoffeln in Spalten schneiden, mit Öl und Salz mischen und bei 200 °C 15 Minuten backen.', 'Lachs dazugeben|Brokkoliröschen und Lachs mit aufs Blech legen und weitere 15 Minuten garen.', 'Servieren|Mit Zitronensaft beträufeln.']),
    ('Gemüselasagne', 'lasagna', 'Reicht auch für den nächsten Tag', 70, 640, 29,
      array['Lasagneplatten|1|pack', 'Zucchini|2|piece', 'Aubergine|1|piece', 'Passierte Tomaten|1|pack', 'Mozzarella|2|pack', 'Schmand|1|pack'],
      array['Gemüse braten|Zucchini und Aubergine würfeln, kräftig anbraten und mit den passierten Tomaten 10 Minuten kochen.', 'Schichten|Platten, Gemüse und Schmand abwechselnd in eine Form schichten, mit Mozzarella abschließen.', 'Backen|Bei 180 °C etwa 40 Minuten goldbraun backen.']),
    ('Hähnchen-Wraps', 'wraps', 'Schnell nach der Arbeit', 20, 530, 41,
      array['Wraps|1|pack', 'Hähnchenbrust|300|g', 'Salat|1|piece', 'Tomaten|2|piece', 'Mais|1|can', 'Joghurt|150|g', 'Paprikapulver|1|tsp'],
      array['Hähnchen braten|Hähnchen in Streifen schneiden, mit Paprikapulver würzen und rundum anbraten.', 'Füllen|Wraps erwärmen, mit Joghurt bestreichen, belegen und einrollen.']),
    ('Gnocchi mit Pesto', 'gnocchi', 'Fertig in einer Viertelstunde', 15, 590, 19,
      array['Gnocchi|1|pack', 'Pesto|1|jar', 'Kirschtomaten|250|g', 'Rucola|50|g', 'Parmesan|30|g'],
      array['Gnocchi braten|Gnocchi in der Pfanne goldbraun braten, halbierte Tomaten kurz mitbraten.', 'Mischen|Pesto unterheben und mit Rucola und Parmesan servieren.']),
    ('Kürbissuppe', 'pumpkin', 'Mit einem Schuss Sahne', 35, 380, 9,
      array['Kürbis|1|piece', 'Kartoffeln|200|g', 'Zwiebeln|1|piece', 'Ingwer|1|piece', 'Sahne|100|ml', 'Gemüsebrühe|3|tsp', 'Brot|1|piece'],
      array['Kochen|Gemüse würfeln, anbraten, mit 800 ml Brühe aufgießen und 20 Minuten weich kochen.', 'Pürieren|Sahne zugeben, fein pürieren und mit Brot servieren.'])
  ) as v (name, image, description, minutes, kcal, protein, ingredients, steps) loop
    insert into public.recipes (household_id, name, image_path, description, duration_minutes, calories, protein, steps)
    values (h, r.name, h || '/' || r.image || '.jpg', r.description, r.minutes, r.kcal, r.protein,
      (select jsonb_agg(jsonb_build_object('title', split_part(s, '|', 1), 'text', split_part(s, '|', 2)) order by n)
       from unnest(r.steps) with ordinality as t (s, n)))
    returning id into v_id;
    for i in select s, n from unnest(r.ingredients) with ordinality as t (s, n) loop
      insert into public.recipe_ingredients (household_id, recipe_id, ingredient_id, amount, unit, sort_order)
      values (h, v_id,
        (select id from public.ingredients where household_id = h and name = split_part(i.s, '|', 1)),
        split_part(i.s, '|', 2)::numeric, split_part(i.s, '|', 3)::public.unit, i.n);
    end loop;
  end loop;

  -- Meals for this week and the next one
  insert into public.meal_plan (household_id, date, recipe_id)
  select h, monday + d.n + w.n * 7, (
    select id from public.recipes where household_id = h
    order by name offset (d.n * 3 + w.n * 2) % 7 limit 1)
  from generate_series(0, 6) as d (n), generate_series(0, 1) as w (n);

  -- Shopping
  insert into public.list_items (household_id, list, name, ingredient_id, category_id, amount, unit, checked_at)
  select h, 'supermarket', n.name, n.id, n.category_id, v.amount, v.unit::public.unit,
    case when v.done then now() end
  from (values
    ('Tomaten', 4, 'piece', false), ('Bananen', 5, 'piece', false), ('Brokkoli', 1, 'piece', false),
    ('Brot', 1, 'piece', false), ('Spaghetti', 250, 'g', false), ('Kokosmilch', 1, 'can', false),
    ('Lachs', 300, 'g', false), ('Parmesan', 70, 'g', false), ('Milch', 2, 'l', true),
    ('Eier', 10, 'piece', true), ('Haferflocken', 1, 'pack', true)
  ) as v (name, amount, unit, done)
  join public.ingredients n on n.household_id = h and n.name = v.name;
  insert into public.list_items (household_id, list, name, category_id)
  select h, c.list, v.name, c.id
  from (values
    ('supermarket', 'Getränke', 'Mineralwasser'), ('supermarket', 'Süßes & Snacks', 'Schokolade'),
    ('drugstore', 'Zähne', 'Zahnpasta'), ('drugstore', 'Haare', 'Shampoo'),
    ('drugstore', 'Waschen & Putzen', 'Waschmittel'),
    ('hardware_store', 'Elektro & Licht', 'LED-Lampen E27'),
    ('hardware_store', 'Schrauben & Kleinteile', 'Dübel 8 mm'),
    ('hardware_store', 'Farben & Tapeten', 'Wandfarbe weiß')
  ) as v (list, category, name)
  join public.categories c
    on c.household_id = h and c.list::text = v.list and c.name = v.category;

  -- Todos
  insert into public.todo_lists (household_id, name) values (h, 'Haushalt') returning id into v_id;
  insert into public.todos (household_id, list_id, title, due_date, repeat_every, repeat_unit, repeat_start) values
    (h, v_id, 'Bad putzen', today, 1, 'week', today),
    (h, v_id, 'Blumen gießen', today + 1, 3, 'day', today + 1),
    (h, v_id, 'Rauchmelder testen', today + 12, 6, 'month', today + 12);
  insert into public.todos (household_id, list_id, title, due_date, done_at) values
    (h, v_id, 'Altglas wegbringen', null, null),
    (h, v_id, 'Paket abholen', today - 1, now());
  insert into public.todo_lists (household_id, name) values (h, 'Wohnzimmer renovieren') returning id into v_id;
  insert into public.todos (household_id, list_id, title, due_date, done_at) values
    (h, v_id, 'Farbe aussuchen', null, now()),
    (h, v_id, 'Wände streichen', today + 9, null),
    (h, v_id, 'Regal aufbauen', null, null);

  -- Contacts, with phone numbers reserved for fiction
  insert into public.contacts (household_id, first_name, last_name, phone, email, birthday, birthday_remind_before, street, house_number, postal_code, city)
  values (h, 'Helga', 'Mustermann', '0221 4710123', '', (today + 16 - interval '75 years')::date, 1440, 'Musterweg', '3', '50667', 'Köln')
  returning id into v_oma;
  insert into public.contacts (household_id, first_name, last_name, phone, email, birthday, note) values
    (h, 'Jonas', 'Beispiel', '0171 3920012', 'jonas@example.com', (today + 41 - interval '34 years')::date, ''),
    (h, 'Lena', 'Beispiel', '0171 3920034', 'lena@example.com', (today + 130 - interval '32 years')::date, ''),
    (h, 'Hausverwaltung', 'Musterhaus', '0221 4710200', 'service@example.com', null, 'Mo bis Fr 9 bis 16 Uhr'),
    (h, 'Tierarztpraxis', 'Pfote', '0221 4710300', '', null, '');

  -- Car
  insert into public.cars (household_id, name, license_plate, vin, first_registration, purchase_date, mileage, fuel, engine_oil, tire_size, tire_pressure, insurer, insurance_number, insurance_cost, breakdown_phone)
  values (h, 'Familienkombi', 'K-MM 1234', 'MUSTER00000000001', make_date(y - 5, 4, 12), make_date(y - 2, 9, 3), 64200, 'Super E10', '5W-30', '205/55 R16', 'vorne 2,3 / hinten 2,5 bar', 'Musterversicherung', 'KFZ-123456', 486, '0221 4710400')
  returning id into v_car;

  -- Appointments
  insert into public.appointments (household_id, title, date, time, category, note, remind_before, repeat_unit, person_id, car_id) values
    (h, 'Zahnarzt', today + 5, '09:30', 'doctor', 'Bonusheft mitnehmen', 1440, null, p_max, null),
    (h, 'Yogakurs', today + 1, '18:30', 'leisure', '', 60, 'week', p_erika, null),
    (h, 'Essen mit Jonas und Lena', today + 2, '19:00', 'leisure', 'Wir bringen den Nachtisch mit', null, null, null, null),
    (h, 'Heizungsablesung', today + 8, '10:00', 'home', '', 1440, null, null, null),
    (h, 'Restmüll', today + 3, null, 'waste', '', null, null, null, null),
    (h, 'Papiertonne', today + 6, null, 'waste', '', null, null, null, null),
    (h, 'Hauptuntersuchung', today + 75, null, 'inspection', '', 40320, null, null, v_car),
    (h, 'Konzert', today + 24, '20:00', 'leisure', '', null, null, null, null);

  -- Pet
  insert into public.pets (household_id, name, species, image_path, birthday)
  values (h, 'Mia', 'cat', h || '/cat.jpg', (today - interval '4 years 3 months')::date) returning id into v_pet;
  insert into public.pet_weights (household_id, pet_id, date, kilograms)
  select h, v_pet, today - n * 45, (array[4.3, 4.4, 4.4, 4.2, 4.1, 4.2, 4.0, 3.9])[n + 1]
  from generate_series(0, 7) as n;
  insert into public.pet_treatments (household_id, pet_id, name, last_date, due_date, remind_before) values
    (h, v_pet, 'Wurmkur', today - 70, today + 20, null);
  insert into public.pet_vaccinations (household_id, pet_id, date, diseases, vaccine, practice, valid_until, remind_before) values
    (h, v_pet, today - 340, '{cat-flu,panleukopenia}', 'Purevax RCP', 'Tierarztpraxis am Park', today + 25, 40320),
    (h, v_pet, today - 340, '{rabies}', 'Purevax Rabies', 'Tierarztpraxis am Park', today + 755, 40320);

  -- Vacation
  insert into public.vacation_allowances (household_id, person_id, year, days, carried_over)
  select h, p.id, v.year, 30, v.carried_over
  from unnest(array[p_max, p_erika]) as p (id), (values (y, 2), (y + 1, 0)) as v (year, carried_over);
  insert into public.vacations (household_id, person_id, title, start_date, end_date)
  select h, p.id, v.title, v.start_date, v.end_date
  from unnest(array[p_max, p_erika]) as p (id), (values
    ('Ostern', make_date(y, 4, 7), make_date(y, 4, 10)),
    ('Dänemark', make_date(y, 7, 13), make_date(y, 7, 31))
  ) as v (title, start_date, end_date);
  insert into public.vacations (household_id, person_id, title, start_date, end_date)
  values (h, p_max, 'Skiurlaub', monday + 49, monday + 53) returning id into v_trip;
  insert into public.vacations (household_id, person_id, title, start_date, end_date)
  values (h, p_erika, 'Skiurlaub', monday + 49, monday + 53);

  -- Countdowns
  insert into public.countdowns (household_id, vacation_id, pinned) values (h, v_trip, true);
  insert into public.countdowns (household_id, contact_id) values (h, v_oma);
  insert into public.countdowns (household_id, title, date, counts_up)
  values (h, 'Zusammen seit', (today - interval '6 years 2 months')::date, true);

  -- Shared expenses
  insert into public.expense_lists (household_id, name) values (h, 'Wochenende an der Ostsee') returning id into v_id;
  insert into public.expense_members (id, household_id, list_id, name) values
    (m_max, h, v_id, 'Max'), (m_erika, h, v_id, 'Erika'), (m_jonas, h, v_id, 'Jonas'), (m_lena, h, v_id, 'Lena');
  insert into public.expenses (household_id, list_id, member_id, to_member_id, title, amount, date) values
    (h, v_id, m_max, null, 'Ferienwohnung', 320, today - 20),
    (h, v_id, m_jonas, null, 'Einkauf', 86.4, today - 19),
    (h, v_id, m_erika, null, 'Fischrestaurant', 124.5, today - 18),
    (h, v_id, m_lena, null, 'Tanken', 71.3, today - 17),
    (h, v_id, m_jonas, m_max, '', 50, today - 10);

  -- Subscriptions
  for r in select * from (values
    ('Fitnessstudio', 620, 29.9, 34.9, 12, 1), ('Musik-Streaming', 900, 14.99, 17.99, null, 1),
    ('Mobilfunk', 400, 19.99, 19.99, 24, 1), ('Tageszeitung', 210, 24.9, 24.9, 6, 1)
  ) as v (name, days, before, now, term, renewal) loop
    insert into public.subscriptions (household_id, name, start_date, term_months, renewal_months)
    values (h, r.name, today - r.days, r.term, r.renewal) returning id into v_id;
    insert into public.subscription_prices (household_id, subscription_id, date, amount) values
      (h, v_id, today - r.days, r.before);
    if r.now <> r.before then
      insert into public.subscription_prices (household_id, subscription_id, date, amount)
      values (h, v_id, today - 150, r.now);
    end if;
  end loop;

  -- Meters, read every month for a good year and a half. The heating has more in winter.
  for r in select * from (values
    ('Strom', 'electricity', 'kWh', '1EMH0012345678', false, 0, null, null, 0.315, 12.9, 82, 18240.0, 2600.0, 1),
    ('Gas', 'gas', 'm³', '7GAS0098765432', true, 18, 11.234, 0.9567, 0.112, 14.5, 130, 4210.0, 1150.0, 1),
    ('Wasser', 'water', 'm³', '8SEN0045678', false, 0, null, null, 4.35, null, null, 312.0, 88.0, null)
  ) as v (name, kind, unit, number, seasonal, even_share, calorific, state, price, base, installment, start, per_year, remind) loop
    insert into public.meters (household_id, name, kind, unit, number, seasonal, even_share, calorific_value,
      state_number, unit_price, base_price, installment, billing_start, remind_day)
    values (h, r.name, r.kind::public.meter_kind, r.unit, r.number, r.seasonal, r.even_share, r.calorific,
      r.state, r.price, r.base, r.installment, (today - interval '15 months')::date, r.remind)
    returning id into v_id;
    insert into public.meter_readings (household_id, meter_id, date, value)
    select h, v_id, d.date, round((r.start + sum(r.per_year * d.share * (1 + 0.06 * sin(d.n)) * case when d.n > 12 then 0.91 else 1 end)
      over (order by d.n))::numeric, 1)
    from (
      select n, (date_trunc('month', today) - make_interval(months => 19 - n))::date as date,
        case when n = 0 then 0 when r.seasonal then 0.18 / 12 + 0.82 *
          (array[170, 150, 130, 80, 40, 13, 13, 14, 30, 80, 120, 160])[
            extract(month from date_trunc('month', today) - make_interval(months => 20 - n))::integer] / 1000.0
        else 1 / 12.0 end as share
      from generate_series(0, 19) as n
    ) as d;
  end loop;

  -- Identity documents
  insert into public.identity_documents (household_id, kind, expiry_date, person_id) values
    (h, 'passport', today + 60, p_max), (h, 'id_card', today + 1500, p_max),
    (h, 'id_card', today + 900, p_erika), (h, 'driving_license', today + 3000, p_erika);

  -- Preventive checks and vaccinations, each person only sees their own
  insert into public.health_profiles (household_id, user_id, birthday, checks_for) values
    (h, u_max, today - interval '38 years 100 days', 'male'),
    (h, u_erika, today - interval '36 years 200 days', 'female');
  insert into public.health_checks (household_id, user_id, check_id, last_date) values
    (h, u_max, 'checkup', today - 400), (h, u_max, 'dental', today - 410),
    (h, u_erika, 'cervix', today - 300), (h, u_erika, 'skin', today - 800);
  for r in select * from (values
    (u_max, 3900, '{tetanus,diphtheria,pertussis}', 'Boostrix', 'Praxis Dr. Sommer'),
    (u_max, 700, '{tbe}', 'FSME-Immun', 'Praxis Dr. Sommer'),
    (u_max, 5200, '{hepatitis-a,hepatitis-b}', 'Twinrix', 'Tropeninstitut'),
    (u_erika, 1500, '{tetanus,diphtheria,pertussis}', 'Covaxis', 'Praxis Dr. Sommer')
  ) as v (user_id, days, diseases, vaccine, practice) loop
    insert into public.vaccinations (household_id, user_id, date, diseases, vaccine, batch, practice, next_date)
    values (h, r.user_id, today - r.days, r.diseases::text[], r.vaccine, 'A' || r.days || 'B', r.practice,
      case when r.diseases = '{tbe}' then today + 395 end);
  end loop;
  insert into public.vaccine_settings (household_id, user_id, disease, complete)
  select h, u, d, true from unnest(array[u_max, u_erika]) as u,
    unnest(array['tetanus', 'diphtheria', 'polio']) as d;

  -- Chat, one message after the other so that the order is right
  for r in select * from (values
    (u_erika, 'Erika', 'Bringst du nachher noch Brot mit?', 190),
    (u_max, 'Max', 'Klar, steht schon auf der Liste 👍', 184),
    (u_erika, 'Erika', 'Super! Heute Abend dann Curry?', 180),
    (u_max, 'Max', 'Gerne, ich bin gegen sechs zu Hause.', 171),
    (u_erika, 'Erika', 'Mia hat übrigens das neue Regal für sich entdeckt 😹', 35)
  ) as v (user_id, author, text, minutes) loop
    insert into public.chat_messages (household_id, user_id, author_name, text, created_at)
    values (h, r.user_id, r.author, r.text, now() - make_interval(mins => r.minutes));
  end loop;
end
$demo$;
