# Self-hosting

Homie uses a [Supabase](https://supabase.com) project as the backend and [Vercel](https://vercel.com) to host the
frontend and the serverless functions. To run it locally with demo data, see the
[README](../README.md#local-setup).

## Services

| Service | Used for | Keys | Required |
| --- | --- | --- | --- |
| Supabase | Postgres, Auth, Storage, Realtime | URL, publishable key, secret key | Yes |
| Vercel | Static hosting, serverless functions | None, holds the others as environment variables | Yes |
| Web Push | Reminders and chat notifications | VAPID key pair and a shared secret, both self-generated | No |
| [Tankerkönig](https://creativecommons.tankerkoenig.de/) | Fuel prices in Germany | API key | No |
| [Open-Meteo](https://open-meteo.com/) | Weather | None | No setup |
| [Photon](https://photon.komoot.io/) | Coordinates of the home address | None | No setup |

Open-Meteo and Photon are called from the browser with the city or address of the home, once one is entered in the app.
Check their terms of use for larger installations.

## 1. Supabase

1. Create a Supabase project and note the database password.
2. Link the repository to the project and apply the migrations. The project id is part of the dashboard URL.

   ```sh
   npm install
   npx supabase login
   npx supabase link --project-ref <project-id>
   npx supabase db push --remote
   ```

   Do not add `--include-seed`, it would create the demo accounts with their public password.
3. **Disable sign-ups** in the Supabase Auth settings. Accounts are created by admins in the app.

## 2. Vercel

1. Fork this repository and import it as a project in Vercel.
2. Set the three required environment variables from [`.env.example`](../.env.example). The URL and the keys are in the project
   settings of Supabase.
3. Deploy. Changes to the variables take effect with the next deployment.

The functions run in Dublin (`dub1`), as set in `vercel.json`. Use a region close to the database.

## 3. First account

Create a user in the Supabase dashboard with auto-confirm enabled. Then make it an admin and add it to the household
created by the migrations, in the SQL editor:

```sql
insert into private.admins (user_id)
select id from auth.users where email = 'you@example.com';

insert into private.household_members (user_id, household_id)
select u.id, h.id from auth.users u cross join public.households h
where u.email = 'you@example.com' and h.name = 'Homie';
```

All other accounts and households can be created on the admin page of the app.

## 4. Push notifications (optional)

1. Create a key pair:

   ```sh
   npx web-push generate-vapid-keys
   ```

2. Set `VITE_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `PUSH_SECRET` in Vercel and deploy again. The secret is any long
   random string.
3. Store the URL of the function and the secret in Supabase Vault, in the SQL editor:

   ```sql
   select vault.create_secret('https://<your-app>/api/send-push', 'push_url');
   select vault.create_secret('<PUSH_SECRET>', 'push_secret');
   ```

4. Enable notifications in the app settings on each device. iOS requires the app to be installed on the home screen.

Without the key pair, reminders and notifications are hidden in the app.

## 5. Fuel prices (optional)

1. Request a free API key from [Tankerkönig](https://creativecommons.tankerkoenig.de/), set it as `TANKERKOENIG_API_KEY` in Vercel and
   deploy again.
2. Enter the home address in the app. The car page then shows nearby stations.

The stations are hidden without a key or when the request fails.

Prices are stored for the history each time the page requests them. An hourly `pg_cron` job can request them as well. It
uses the `push_secret` from [step 4](#4-push-notifications-optional) and needs the URL of the function:

```sql
select vault.create_secret('https://<your-app>/api/fuel-stations', 'fuel_url');
```

## Updates and backups

The net salary calculator, the preventive checks and the vaccinations follow German rules that change over time.
[Maintenance](maintenance.md) lists what to update and where.

Apply new migrations with `npx supabase db push --remote` before deploying a new version. Homie has no backup feature,
backups of the database and the storage bucket have to be set up separately.
