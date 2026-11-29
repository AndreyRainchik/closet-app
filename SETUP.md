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
3. **Auth → Sign In / Providers → Email:** enabled. Optionally turn off "Allow new users to sign up" after you
   (and the second user) have signed in once.
4. **Auth → URL Configuration:**
   - Site URL: your Cloudflare Pages URL, e.g. `https://closet-xyz.pages.dev`
   - Redirect URLs: `https://closet-xyz.pages.dev/**`, `http://localhost:3000/**`
5. **Custom SMTP (free; required before templates can be edited):** Auth → Emails → SMTP Settings.
   Easiest is Gmail: turn on 2-Step Verification, create an app password at
   https://myaccount.google.com/apppasswords, then set host `smtp.gmail.com`, port `465`, username = your
   Gmail address, password = the 16-character app password, sender email = the same address.
   This also lifts the built-in mailer's limit of a few emails per hour.

   Then **Auth → Emails → Magic Link template:** add the code so the installed iOS app can sign in
   (links from Mail open in Safari, which doesn't share storage with the home-screen app):
   ```html
   <h2>Sign in to Closet</h2>
   <p><a href="{{ .ConfirmationURL }}">Sign in</a></p>
   <p>Or enter this code in the app: <strong>{{ .Token }}</strong></p>
   ```
6. **Project Settings → API:** copy the Project URL and the anon / publishable key into `web/.env.local`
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
2. Open the app from the home screen, enter your email, type the code from the email.
3. Turn on Airplane Mode, close the app, reopen it: the shell and your session should load.
