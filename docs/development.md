# Development

Notes on the setup, the database and the individual features. The [README](../README.md) has an overview of the stack,
the architecture and the project structure. Rules and rates that have to be updated by hand are listed in
[Maintenance](maintenance.md).

## Commands

```sh
npm run dev      # start the dev server
npm run lint     # run Oxlint
npm test         # run the unit tests
npm run build    # type-check and build to dist/
```

The environment variables are described in the [local setup](../README.md#local-setup) and in `.env.example`. The dev
server also runs `api/admin.ts` and `api/fuel-stations.ts`, but not `api/send-push.ts`.

## Database

The schema is defined by the migrations in `supabase/migrations/`. The local database needs Docker.

```sh
npm run db:start   # start the local database and apply migrations
npm run db:reset   # rebuild it from the migrations and the test data (deletes other local data)
npm run db:test    # run the tests in supabase/tests/
npm run db:types   # regenerate src/lib/database.types.ts after a schema change
```

`supabase/demo.sql` contains the demo household. The accounts and the command to refresh its dates are at the top of the
file. Its pictures (CC0) are in `supabase/seed/recipe-images/`.

## Households and accounts

Each table in the `public` schema has a `household_id`. It defaults to `private.household_id()`, which returns the household
of the current user, and the row level security policies compare it with the same function. Queries in the app therefore
do not filter by household. A new table needs the column, a policy and foreign keys that include `household_id`.
`supabase/tests/households.test.sql` fails if the column or the policy is missing.

Health data is an exception: the policies of `health_profiles`, `health_checks`, `vaccinations` and `vaccine_settings`
also compare the account, so other members of the household cannot read it. The rows move along when the account is
assigned to another household.

A user belongs to at most one household. A trigger fills new households with the default shopping lists, sections and
ingredients.

Admins are listed in `private.admins`. They can create, lock and delete accounts and households and assign accounts, but
have no access to the data of other households. They also see when an account was last active: open apps call
`report_online` every minute. The first admin is added in the SQL editor:

```sql
insert into private.admins (user_id) select id from auth.users where email = 'someone@example.com';
```

Changes to accounts go through the Vercel Function `api/admin.ts`, because the Supabase Admin API needs the
`SUPABASE_SECRET_KEY`. The function first calls `admin_users` with the token of the caller, which fails for anyone who is
not an admin. All other admin actions are `admin_*` functions in the database.

For locked accounts and households, `private.household_id()` returns null, so a lock takes effect immediately. Locking an
account also deletes its push subscriptions, which are created again when the app is opened after unlocking. A household
has to be locked before it can be deleted, which also deletes its data and pictures. Pictures are stored in a folder named
after the household id. Older ones without a folder are listed in `private.old_images`.

The name on the start page comes from the user metadata. Changes show up after the next token refresh, within an hour:

```sql
update auth.users set raw_user_meta_data = raw_user_meta_data || '{"name": "Someone"}'
where email = 'someone@example.com';
```

The tab settings (order, visibility, quick access) are also in the user metadata, under `tabs`.

## Deployment

The initial setup is described in [Self-hosting](self-hosting.md).

Vercel builds and deploys every push to `main`. Migrations are applied separately with `npx supabase db push --remote`.

## Weather

The start page and the week show the forecast from [Open-Meteo](https://open-meteo.com/). The browser requests it directly,
using coordinates looked up from the postal code or city of the home. No API key is needed for noncommercial use. The
response is cached for 30 minutes, pull to refresh does not reload it earlier.

## Fuel prices

The car page shows the three nearest stations that sell the fuel of the selected car. The data comes from
[Tankerkönig](https://creativecommons.tankerkoenig.de/) (CC BY 4.0, attribution required) through the Vercel Function
`api/fuel-stations.ts`, which only answers members of a household. The API key allows one request per minute.

Distances start at the home address. The browser looks up its coordinates once with [Photon](https://photon.komoot.io/)
(OpenStreetMap) and falls back to the coordinates of the city if the street is not found.

Each station has a chart with the lowest price per day and hour for the last seven days. Tankerkönig has no price history,
so the function stores the prices of each request in `private.fuel_prices`. It also stores the location, which the
`pg_cron` job `private.check_fuel_prices()` requests again 55 minutes after the last request, between 6:00 and 23:00. The
job uses the `push_secret` of the [push notifications](#push-notifications) and the URL of the function. Without them,
only requests from the page are stored:

```sql
select vault.create_secret('https://<app>/api/fuel-stations', 'fuel_url');
```

Without an API key, the stations are hidden (`src/lib/features.ts`).

## People

People are created in the settings and assigned to appointments, vacations and identity documents, which are shown in
their color. They do not need an account. `people.user_id` optionally links a person to one, which decides who gets the
reminders about identity documents. Assigning an account to a household adds a linked person with its first name, or links
an existing one of the same name (trigger `private.link_person()`). The link can also be set in the settings.

## Shopping lists

Each list has a kind, which determines its sections: supermarket, drugstore, hardware store or none. Lists of
the same kind share the sections and their order. Deleting a list only deletes its items, the sections stay
for the ingredients. Every household has one default list each for the supermarket, the drugstore and the
hardware store, which cannot be renamed or deleted. The ingredients of meals always go on the default
supermarket list.

## Vacation

Vacation days are counted from Monday to Friday, without public holidays. The holidays are calculated in
`src/lib/holidays.ts` for the German state set with the home address. One-off holidays have to be added there.

## Countdowns

A countdown has a day of its own or follows an appointment, a vacation or a birthday, and is deleted with
it. Repeating ones start again for the next time. Days of their own can also be counted up from
(`src/lib/countdown.ts`).

## Subscriptions

Subscriptions are paid on the day of the month they started. The sum of all payments uses the price of each
month, so a new price needs the day it starts. The next day to cancel for comes from the start, the first
term, how long it renews and the notice period (`src/lib/subscription.ts`).

## Consumption

Meters belong to the household, everything else is calculated from their readings (`src/lib/meter.ts`). The consumption
between two readings is spread over the days: evenly, or for heating by the degree day numbers of VDI 2067, of which a
share for hot water can stay even. The projection for the billing year uses the readings where there are any and the rate
of the last twelve months for the rest. An exchanged meter is a reading with `new_start`. Gas is converted to kWh with the
calorific value and the state number from the bill, its price is always per kWh.

The `pg_cron` job `private.send_meter_reminders()` reminds the household at 9:00 on the chosen day of the month, except
for meters that were read in the last days.

## Identity documents

`identity_documents` stores the kind, the person and the last valid day, no numbers or pictures. All members of the
household can see the documents.

The `pg_cron` job `private.send_document_reminders()` runs at 9:00 and sends a reminder three months and again 28 days
before the last day. It goes to the devices of the linked account, or to the whole household if the person has none.

The vacation dialog shows a warning if an identity card or passport expires before the end of the vacation, or a passport
within six months after it (`travelWarnings()` in `src/lib/identity-document.ts`).

## Preventive checks and vaccinations

The recommendations for Germany are in `src/lib/health-checks.ts` and `src/lib/vaccines.ts`. They depend on the birthday
and the choice of checks in the profile. The database only stores when something was last done, no results. Vaccinations
count as overdue only after an earlier entry, otherwise as missing. Dates set by hand take precedence over the
recommendation. The vaccine names suggested in the form are in `src/lib/vaccine-products.ts`.

The app calculates the days of the next reminders and stores them in `health_profiles` whenever the profile or one of the
two pages is open (`src/hooks/use-health-reminders.ts`). The `pg_cron` job `private.send_health_reminders()` sends them at
9:00, only to the devices of that account. The notification for checks does not name the check, because it is visible on
the lock screen.

## Net salary

The calculation runs in the browser and nothing is stored. The wage tax in `src/lib/wage-tax.ts` follows the
[official plan](https://www.bundesfinanzministerium.de/Web/DE/Themen/Steuern/Steuerarten/Lohnsteuer/Programmablaufplan/programmablaufplan.html)
of the Federal Ministry of Finance, the contributions are in `src/lib/net-salary.ts`. Both are updated manually:

- **2027:** The tax reform was not passed in time, so employers have to use the plan of 2026 for now
  ([letter of December 4, 2026](https://www.bundesfinanzministerium.de/Content/DE/Downloads/Steuern/Steuerarten/Lohnsteuer/Programmablaufplan/2026-12-04-berechnung-ermittlung-LSt-ab-Januar-2027.pdf?__blob=publicationFile&v=3)).
  Replace the constants once the plan for 2027 is published, and the note at the bottom of the page.
- **Every year:** Copy the values of the test tables at the end of the new plan into `src/lib/wage-tax.test.ts`, then
  change the constants and the tariff until the tests pass. Also check the plan for new steps.

## Push notifications

Appointments, birthdays of contacts, pet treatments, pet vaccinations and todos with a due date can have a reminder, which is sent to all
devices of the household that have notifications enabled. For vaccinations, only the latest entry for each disease counts. Subscriptions are stored in `push_subscriptions`. The reminders
for [meters](#consumption), [identity documents](#identity-documents) and [health](#preventive-checks-and-vaccinations) have jobs of their own.

The `pg_cron` job `private.send_due_reminders()` runs every minute and calls the Vercel Function `api/send-push.ts` through
`pg_net`. New chat messages call it immediately (`private.push_chat_message()`), for all devices of the household except
those of the author. The URL of the function and the `PUSH_SECRET` are stored in Supabase Vault:

```sql
select vault.create_secret('https://<app>/api/send-push', 'push_url');
select vault.create_secret('<PUSH_SECRET>', 'push_secret');
```

Changing the VAPID key pair invalidates all existing subscriptions. On iOS, notifications require version 16.4 and the app
installed on the home screen.

## Offline

The service worker, generated by `vite-plugin-pwa`, precaches the app. Query data is persisted to `localStorage`
(`src/lib/persistence.ts`), pictures are kept in the Cache API (`src/lib/images.ts`).

Changes to shopping lists, todos, appointments, contacts, vacations, countdowns, expenses, subscriptions, meters,
identity documents, health data, chat messages, pets, cars and the home can be made offline. `registerOfflineChanges()` in
`src/lib/offline-changes.ts` sets the mutation defaults for them:

- `applyChange` updates the cached data optimistically, `sendChange` sends the change to Supabase. Both have to be
  idempotent, because a change can be applied or sent more than once.
- Mutations with the same scope run one after the other, in the order they were made.
- Network errors are retried, errors returned by the database are not.
- Pending mutations are persisted and resumed when the app starts.

All other changes need a connection.

## Conventions

Code, comments and docs are in English, the user interface is in German.

`public/icon.svg` is the source of the PNG icons, `public/favicon.svg` a cropped version of it.
