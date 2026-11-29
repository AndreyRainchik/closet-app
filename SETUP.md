# Manual setup (M0)

Things the code can't do for you. Do them once, in this order.

## 1. Supabase project

1. Create a project at https://supabase.com/dashboard (free tier). Pick a region near you; save the DB password.
2. Link and push the migrations (from the repo root):
   ```sh
   cd web
   npx supabase login
   npx supabase link --project-ref <project-ref> --workdir ..
   npx supabase db push --remote --workdir ..
   npm run gen:types          # regenerates src/lib/database.types.ts from the live schema
   ```
   Supabase CLI v3 targets a local Docker stack by default; `--remote` means the linked project.
3. **Auth → Sign In / Providers → Email:** enabled, "Confirm email" on, minimum password length 8.
   No SMTP or template edits needed: sign-in is email + password, and the default templates are fine for
   the sign-up confirmation and password-reset emails (the built-in mailer allows a few per hour).
   After you (and the second user) have created accounts, turn off "Allow new users to sign up".
4. **Auth → URL Configuration:**
   - Site URL: your Cloudflare Pages URL, e.g. `https://closet-xyz.pages.dev`
   - Redirect URLs: `https://closet-xyz.pages.dev/**`, `http://localhost:3000/**`
5. **Project Settings → API:** copy the Project URL and the anon / publishable key into `web/.env.local`
   (see `web/.env.example`).

## 2. Cloudflare (Workers with static assets)

The app deploys as a Worker that only serves static files, configured by `web/wrangler.jsonc`
(the `name` there must match the Worker's name in the dashboard).

Dashboard → Workers & Pages → the Worker → Settings → Build:
- Root directory: `web`
- Build command: `npm run build`
- Deploy command: `npx wrangler deploy`
- Non-production branch deploy command: `npx wrangler preview` (Cloudflare Previews; needs the `previews`
  block in `wrangler.jsonc`). `wrangler versions upload` fails on this Worker with a misleading
  "name must match" error: the build system's Worker tag for branch builds doesn't match the production one.
- **Build** variables (not runtime variables): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `NODE_VERSION=22`.
  Vite bakes them into the app at build time; the Worker itself needs none.

Then put the `*.workers.dev` URL into Supabase's Site URL / Redirect URLs (step 1.4), plus
`https://*-closet-app.<subdomain>.workers.dev/**` if you want to sign in on preview URLs.

SPA routing comes from `not_found_handling: "single-page-application"`; cache headers from `web/public/_headers`.

## 3. M0 gate on iPhone

1. Open the app URL in Safari → Share → Add to Home Screen.
2. Create your account (in Safari or the app), tap the confirmation link in the email, then open the app
   from the home screen and sign in with your email and password.
3. Turn on Airplane Mode, close the app, reopen it: the shell and your session should load.

# Manual setup (M1)

## 1. AI key and function secrets

Create an API key at https://platform.claude.com (Settings → API keys), then put the secrets in
`supabase/.env.local` (gitignored) so the key never lands in shell history:

```sh
AI_PROVIDER=anthropic
AI_API_KEY=sk-ant-...
AI_MODEL_FAST=claude-haiku-5-5     # tagging
AI_MODEL_STRONG=claude-opus-5-5    # ranking and trip plans (M2/M3)
```

## 2. Push the schema and deploy the function (from `web/`)

```sh
npx supabase db push --remote --workdir ..
npx supabase secrets set --env-file ../supabase/.env.local --workdir ..
npx supabase functions deploy tag-item --use-api --workdir ..
npm run gen:types
```

Do this **before** merging the M1 branch: the new frontend expects the new tables.

## 3. Check it

Add one photo in the app (Closet → + Add). The first run downloads the background-removal model
(~40 MB). Within a few seconds the item should appear under "to review" with tags filled in.
Every AI call is recorded in the `ai_log` table (tokens, raw response, errors): Supabase dashboard →
Table Editor → `ai_log`.

# Manual setup (M1.5: import by URL)

From `web/`, before merging the branch:

```sh
npx supabase db push --remote --workdir ..
npx supabase functions deploy tag-item import-url --use-api --workdir ..
npm run gen:types
```

`tag-item` is redeployed too: tagging moved into shared code that both functions use.
No new secrets. Large retailers often block automated requests; those links fail with a
message suggesting you save the image and add it as a photo.

# Manual setup (M2: daily outfit pick)

## 1. Keys and secrets

From `supabase/functions`, generate VAPID keys for Web Push (once):

```sh
npx -y deno run _shared/push_keygen.ts
```

Add to `supabase/.env.local` (with a fresh random cron secret, e.g. `openssl rand -hex 32`):

```sh
VAPID_KEYS_JSON='{"publicKey":{…},"privateKey":{…}}'   # from the keygen output
VAPID_SUBJECT=mailto:you@example.com
CRON_SECRET=<random hex>
```

Add `VITE_VAPID_PUBLIC_KEY=<keygen output>` to `web/.env.local` **and** to the Cloudflare Worker's
**Build** variables (Production and Preview), then rebuild.

## 2. Schema, secrets, functions (from `web/`)

```sh
npx supabase db push --remote --workdir ..
npx supabase secrets set --env-file ../supabase/.env.local --workdir ..
npx supabase functions deploy daily-pick --no-verify-jwt --use-api --workdir ..
npx supabase functions deploy geocode --use-api --workdir ..
npm run gen:types
```

`daily-pick` must always be deployed with `--no-verify-jwt`: pg_cron calls it with the cron secret
instead of a user token (the function checks user tokens itself for app requests).

## 3. Vault secrets for the cron job

Supabase dashboard → SQL Editor, run once (same CRON_SECRET as above):

```sql
select vault.create_secret('https://<project-ref>.supabase.co', 'project_url');
select vault.create_secret('<CRON_SECRET>', 'cron_secret');
```

Check it's running after 15 minutes: `select * from cron.job_run_details order by start_time desc limit 5;`
and `select status_code, content::text from net._http_response order by created desc limit 5;`

## 4. In the app

Settings → set home location, units, warmth, pick time → "Turn on for this device" (iPhone: from the
Home Screen app) → "Send test". Then Today → "Get today's picks".
