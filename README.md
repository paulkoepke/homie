<div align="center">

<img src="public/favicon.svg" width="128" alt="Homie icon: a house with a smile">

# Homie

**A self-hostable household organizer, built with React and Supabase.**

[Features](#features) · [Architecture](#architecture) · [Local setup](#local-setup) · [Self-hosting](docs/self-hosting.md) · [Screenshots](docs/screenshots)

[![CI](https://github.com/paulkoepke/homie/actions/workflows/ci.yml/badge.svg)](https://github.com/paulkoepke/homie/actions/workflows/ci.yml)
![React](https://img.shields.io/badge/React_19-20232a?logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-3178c6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_4-0f172a?logo=tailwindcss)
![Supabase](https://img.shields.io/badge/Supabase-1c1c1c?logo=supabase)
![Vercel](https://img.shields.io/badge/Vercel-000?logo=vercel)

<br>

<img src="docs/screenshots/home.webp" width="24%" alt="Start page with weather, a countdown, due todos, the next meal and upcoming appointments">
<img src="docs/screenshots/week.webp" width="24%" alt="Week with a meal for every day, appointments and weather">
<img src="docs/screenshots/lists.webp" width="24%" alt="Shopping lists for the supermarket, the drugstore and the hardware store">
<img src="docs/screenshots/recipe.webp" width="24%" alt="Recipe with picture, nutrition and ingredients">

</div>

Homie is a web app for organizing a household: recipes and meal planning, shopping lists, todos, appointments, shared
expenses and a few other things. Members of a household share the same data. The app is a PWA, so it can be installed on
the phone and works offline for the most part.

The interface is in German. This repository is a snapshot, development continues in a private one. The people and data
in the screenshots are made up.

The health features are meant as a personal overview. Homie is not a medical device and does not replace medical advice,
and the recommendations and vaccine data it contains may be outdated or incomplete.

## Features

- **Food:** recipes with ingredients and nutrition, a weekly meal plan, shopping lists sorted by store section
- **Planning:** appointments, todo lists, countdowns, a vacation calendar with the public holidays of the German states
- **Money:** shared expenses, subscriptions with cancellation dates, a German net salary calculator
- **Home:** monthly housing costs, meter readings with projected costs, cars with nearby fuel prices,
  pets with weight, vaccination card, chip number and treatments, expiry dates of identity cards, passports and
  driving licenses
- **Health:** preventive checks recommended in Germany and a vaccination card, visible only to the own account
- **Communication:** group chat, contacts with birthdays, push notifications
- **Administration:** several households per installation, pages to manage accounts and households

<div align="center">

<img src="docs/screenshots/appointments.webp" width="24%" alt="Upcoming appointments with people and categories">
<img src="docs/screenshots/vacation.webp" width="24%" alt="Vacation calendar with the remaining days per person">
<img src="docs/screenshots/pet.webp" width="24%" alt="Page of the cat with photo, weight and vaccination card">
<img src="docs/screenshots/chat.webp" width="24%" alt="Group chat">

<img src="docs/screenshots/expense-list.webp" width="24%" alt="Shared expenses of a weekend trip">
<img src="docs/screenshots/subscriptions.webp" width="24%" alt="Subscriptions with total cost and cancellation dates">
<img src="docs/screenshots/car.webp" width="24%" alt="Page of the car with fuel stations nearby">
<img src="docs/screenshots/net-salary.webp" width="24%" alt="Net salary calculator">

<img src="docs/screenshots/consumption.webp" width="24%" alt="Meters for electricity, gas and water with their projected costs">
<img src="docs/screenshots/meter.webp" width="24%" alt="Page of a meter with a chart of the monthly consumption">
<img src="docs/screenshots/health-checks.webp" width="24%" alt="Recommended preventive checks">
<img src="docs/screenshots/vaccinations.webp" width="24%" alt="Vaccination card with the status per disease">

<img src="docs/screenshots/documents.webp" width="24%" alt="Identity documents of the household, sorted by when they expire">
<img src="docs/screenshots/vacation-dialog.webp" width="24%" alt="Dialog of a vacation with a warning about a passport that expires soon">
<img src="docs/screenshots/pet-vaccinations.webp" width="24%" alt="Vaccination card of the cat with every entry">

[See all screenshots](docs/screenshots)

</div>

## Tech stack

| | |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, React Router, TanStack Query, Tailwind CSS 4, shadcn/ui |
| Backend | Supabase: Postgres, Auth, Storage, Realtime |
| Serverless functions | Vercel Functions (Node.js) |
| PWA | vite-plugin-pwa (Workbox), Web Push |
| Tests and linting | Vitest, pgTAP, Oxlint, GitHub Actions |

## Architecture

```mermaid
flowchart LR
  App[React PWA] <-->|supabase-js| DB[(Supabase)]
  App -->|"/api/admin, /api/fuel-stations"| API[Vercel Functions]
  API -->|secret key| DB
  DB -->|"pg_cron, pg_net"| API
  API -->|"/api/send-push: Web Push"| App
```

**Data access.** The frontend is a single-page app that uses `supabase-js` for queries, authentication, file uploads and
Realtime. The TypeScript types are generated from the database schema. Operations that change several tables at once,
such as saving a recipe with its ingredients, are Postgres functions called with `rpc()`.

**Authorization.** Users sign in with email and password through Supabase Auth and belong to one household. Each table
has a `household_id` column, which defaults to the household of the current user and is checked by row level security
policies. Health data is also restricted to the own account. Foreign keys between these tables include `household_id`.
Pictures are in a private storage bucket with equivalent policies.

**Caching and offline use.** TanStack Query holds the server state and persists it to `localStorage`. Changes to most
data, for example shopping lists, todos and appointments, are optimistic mutations. They are persisted as well and sent
in order once the device is online ([`offline-changes.ts`](src/lib/offline-changes.ts)). Recipes, ingredients and the
meal plan can be read offline, but only changed online.

**Live updates.** The app subscribes to `postgres_changes` through Supabase Realtime and invalidates the matching queries
when a row changes.

**Serverless functions.** There are three Vercel Functions in [`api/`](api):

| Function | Purpose |
| --- | --- |
| `admin.ts` | Creates, updates, locks and deletes accounts through the Supabase Admin API, deletes households |
| `fuel-stations.ts` | Requests fuel prices from Tankerkönig and stores them for the price history |
| `send-push.ts` | Sends Web Push notifications |

**Reminders.** `pg_cron` jobs select the due reminders and call `send-push.ts` through `pg_net`.
New chat messages call the same function.

The [development docs](docs/development.md) describe the individual features in more detail.
[Maintenance](docs/maintenance.md) lists the rules and rates that have to be updated by hand.

## Project structure

```text
api/                  Vercel Functions
public/               Icons and the push part of the service worker
src/components/       Shared components, shadcn/ui components in ui/
src/hooks/            React hooks
src/lib/              Queries, mutations and logic, with unit tests next to the files
src/pages/            One component per route
supabase/migrations/  Database schema
supabase/tests/       pgTAP tests
```

## Local setup

Requires Node.js and Docker.

```sh
npm install
npx supabase start            # starts Supabase, applies the migrations and loads the demo data
npx supabase status -o env    # prints the local URL and keys
```

Create `.env.development.local` with these values:

```sh
VITE_SUPABASE_URL=<API_URL>
VITE_SUPABASE_PUBLISHABLE_KEY=<PUBLISHABLE_KEY>
SUPABASE_SECRET_KEY=<SECRET_KEY>
```

Start the dev server with `npm run dev` and sign in as `max.mustermann@example.com` with the password `demo1234`.

Push notifications and fuel prices need additional keys and are hidden without them. See
[Self-hosting](docs/self-hosting.md) for these and for the deployment to Supabase and Vercel.

## Tests

```sh
npm test           # unit tests (Vitest)
npm run db:test    # database tests (pgTAP), needs the local database
npm run lint       # Oxlint
```

The unit tests cover the logic in `src/lib/`, the database tests the policies, functions and triggers. The CI workflow
runs both, the linter and the build on pushes to `main` and on pull requests.

## License

[PolyForm Noncommercial 1.0.0](LICENSE.md): hosting, changing and sharing Homie is allowed for noncommercial
purposes.

## Credits

Weather by [Open-Meteo](https://open-meteo.com/), fuel prices by [Tankerkönig](https://creativecommons.tankerkoenig.de/)
(CC BY 4.0), places by [Photon](https://photon.komoot.io/) and OpenStreetMap. The food and cat photos are
public domain (CC0).

Built with the help of [Claude Code](https://claude.com/claude-code).
