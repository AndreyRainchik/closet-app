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

## 2. Cloudflare Pages

1. Push this repo to GitHub.
2. Cloudflare dashboard → Workers & Pages → Create → Pages → Connect to Git → pick the repo.
3. Build settings:
   - Framework preset: None (or Vite)
   - Root directory: `web`
   - Build command: `npm run build`
   - Output directory: `dist`
   - Env vars (Production and Preview): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `NODE_VERSION=22`
4. Deploy, then put the `*.pages.dev` URL into Supabase's Site URL / Redirect URLs (step 1.4).

SPA routing works without a `_redirects` file: Pages serves `index.html` for unknown paths when the build has
no `404.html`. Cache headers live in `web/public/_headers`.

## 3. M0 gate on iPhone

1. Open the Pages URL in Safari → Share → Add to Home Screen.
2. Create your account (in Safari or the app), tap the confirmation link in the email, then open the app
   from the home screen and sign in with your email and password.
3. Turn on Airplane Mode, close the app, reopen it: the shell and your session should load.
