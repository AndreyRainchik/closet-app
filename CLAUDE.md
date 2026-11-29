# AI Closet App

Personal AI closet / stylist PWA, modeled on Acloset (https://www.acloset.app). Single user (maybe two). Not a commercial product: no billing, no app-store listing, no scale work.

Full approved plan: https://claude.ai/artifact/Nu2ewpqZykEv7UMgsyoeTV

## Goals

- Every item I own is in the app with accurate tags.
- Each morning I get a weather-aware outfit from my own clothes that I'd actually wear.
- A trip of any length produces a day-by-day outfit plan and packing checklist from my own clothes.

## Stack

| Layer | Choice |
| --- | --- |
| Frontend | React + Vite + TypeScript, `vite-plugin-pwa` (manifest, icons, service worker) |
| UI | Tailwind + a headless component library, mobile-first |
| Backend | Supabase: Postgres, auth (email + password; magic links don't reach an installed iOS PWA), storage, edge functions, `pg_cron` |
| AI | Hosted vision + LLM API behind **one provider adapter** (Claude / OpenAI / Gemini / Grok). Cheap tier for tagging, stronger tier for ranking and trip capsules. Provider chosen after a bake-off on 20–30 real items. |
| Background removal | `@imgly/background-removal`, runs in the browser (AGPL, fine for personal use). Hosted API only as fallback. |
| Weather | Open-Meteo (free, no key, attribution required). Forecast up to 16 days; historical archive for trips further out. |
| Push | Web Push with VAPID keys (iOS requires the PWA installed to the home screen) |
| Hosting | Cloudflare Workers static assets for the frontend (`web/wrangler.jsonc`); Supabase hosted free tier for the backend |

**Explicitly out of scope:** calendar integration, home-screen widgets, virtual try-on, social features.

## Architecture rules

- **No API keys in the client.** All AI, weather and push calls go through Supabase edge functions.
- Background removal happens on the device before upload; upload original, cutout and a 384px JPEG thumbnail (flattened on the tile color). Grids use thumbnails; the item page uses the cutout. Items without a thumbnail are backfilled by the app.
- Photos are private: show them via signed URLs from `lib/photos.ts`, which keeps one URL per photo for 7 days (persisted) so the browser and service worker can cache images. Images load with `crossOrigin="anonymous"` so the service worker gets cacheable (non-opaque) responses.
- **Code applies hard rules, the LLM applies taste.** Filter by weather / availability / formality in code first, send the LLM a small candidate set as text, and have it return **IDs only** (for daily picks: candidate IDs like `C4`, each a code-built combination of item IDs, so the model can't invent outfits). Always validate returned IDs (known candidate, items exist, belong to user, status = available) before saving or showing; fall back to the code ranking if the model fails.
- The stylist rules (`supabase/functions/_shared/stylist/`) are pure TS with no npm imports, shared by edge functions and the web app (swap suggestions use the same rules as the server).
- Every LLM call uses a strict JSON schema and logs tokens + raw response.
- Every table has `user_id` with row-level security, even with one user.
- Every new table also needs explicit `GRANT`s to `authenticated` (and `service_role`) in the migration that creates it: this project does not auto-expose new tables to the Data API. Without grants the app gets "permission denied for table …". `anon` gets nothing.

## Provider adapter

One module (edge function shared code), e.g. `supabase/functions/_shared/ai/`:

```ts
interface AIProvider {
  tagItem(input: TagItemInput): Promise<AIResult<ItemTags>>;          // vision, cheap tier
  rankOutfits(input: RankInput): Promise<AIResult<RankedOutfit[]>>;   // text, strong tier (M2)
  planTrip(input: TripInput): Promise<AIResult<TripPlan>>;            // text, strong tier (M3)
}
// AIResult = { value, provider, model, usage: { inputTokens, outputTokens }, raw } — callers log it to ai_log.
```

Provider and model names come from env vars (`AI_PROVIDER`, `AI_MODEL_FAST`, `AI_MODEL_STRONG`). Validate every response with zod.
Implemented: `anthropic` (Claude; structured outputs via `messages.parse` + zod). OpenAI / Gemini / xAI adapters get added for the bake-off.
Current defaults: `AI_MODEL_FAST=claude-haiku-5-5`, `AI_MODEL_STRONG=claude-opus-5-5`.

The tag vocabulary (categories, colors, patterns, seasons, warmth/formality scales) lives in
`supabase/functions/_shared/vocab.ts` and is imported by the web app too; DB check constraints mirror it.

## Data model

| Table | Key fields |
| --- | --- |
| `items` | name, photo_url, cutout_url, thumb_path (storage paths in private buckets `originals` / `cutouts` / `thumbs`), category (= outfit slot), subcategory, colors[], pattern, material, warmth (1–5), formality (1–5), seasons[], waterproof, status (`available` / `laundry` / `stored` / `retired`), brand, size, price, purchase_date, source_url, ai_raw jsonb |
| `outfits` | name, source (`manual` / `daily` / `trip`), occasion, canvas_layout jsonb |
| `outfit_items` | outfit_id, item_id, slot (`top` / `bottom` / `one_piece` / `outer` / `shoes` / `accessory`) |
| `wear_log` | date, outfit_id (nullable), item_ids[], weather jsonb |
| `daily_picks` | date, candidates jsonb (3 picks: id, items [{slot,item_id}], reason, source, swapped), weather jsonb (forecast + `target`: the plan, warmth offset, formality and rain rule used), chosen_index, chosen_outfit_id, feedback (`liked` / `skipped` / `worn` / `swapped`), reason (user's note) |
| `trips` | destination, lat, lon, start_date, end_date, activities[], laundry_available, weather_summary jsonb |
| `packing_items` | trip_id, item_id, packed, days_used int[] |
| `profile` | home_lat, home_lon, home_label, timezone, units, warmth_offset (−2…2; each step = dress as if 3 °C colder), daily_formality, auto_pick (cron skips when off; Today offers a button), pick_time, notify, style_notes |
| `push_subscriptions` | endpoint (unique), p256dh, auth, user_agent, last_success_at — one row per device |
| `intake_drafts` | photo_path, cutout_path, status (`pending` / `tagging` / `ready` / `error`), tags jsonb, ai_meta, error. Id is reused as the item id on save. |
| `ai_log` | fn, provider, model, input/output tokens, duration_ms, request, response, error (written by edge functions with the service role) |

Warmth, formality and status are required on every item; the stylist depends on them.

## Pipelines

### Item intake
1. Camera or library (multi-select for batch add).
2. Background removal on device → upload original + cutout.
3. Edge function `tag-item` → `tagItem()` with JSON schema.
4. Review card: user confirms/edits tags. Corrections are derived by diffing `items.ai_raw.tags` against the saved item; the 5 most recent are sent as hints in future tagging prompts.

### Daily outfit pick (M2)
1. `pg_cron` triggers edge function `daily-pick` each morning.
2. Fetch Open-Meteo forecast for home location (high/low, apparent temp, precip probability, wind).
3. Filter: status = available; warmth fits temp range + `warmth_offset`; waterproof outer/shoes if rain chance above threshold; not worn in last N days.
4. Generate 20–40 valid combos (top + bottom or one_piece, + shoes, + outer when needed); score in code.
5. `rankOutfits()` with top candidates as text + recent feedback → top 3 with one-line reasons, IDs only.
6. Validate IDs → save to `daily_picks` → send Web Push (text only).
7. Today screen: wore it / skip / swap a piece → `daily_picks.feedback` + `wear_log`.

### Trip packing (M3)
1. Form: destination (geocode), dates, activities, laundry yes/no.
2. Weather: forecast if trip starts within 16 days, else same dates over previous years from the historical archive.
3. Code computes outfit slots per day and temp range.
4. `planTrip()` builds a mix-and-match capsule (fewest items covering every slot) → day-by-day outfits + packing list.
5. Validate: every day covered, IDs real, rain layer if needed. Checklist UI; re-plan keeps already-packed items.

## Milestones

### M0 · Foundation  ✅ done 2026-11-28
- [x] Scaffold React + Vite + TypeScript + Tailwind + `vite-plugin-pwa` (manifest, icons, offline shell)
- [x] Supabase project: email + password auth, migrations for all tables above, RLS policies, storage buckets (`originals`, `cutouts`)
- [x] Generated Supabase TypeScript types; typed client wrapper
- [x] Deploy frontend to Cloudflare (Workers static assets) with HTTPS
- **Gate (passed):** installed on iPhone home screen, signs in, opens offline.

### M1 · Closet MVP  ✅ done 2026-11-29
- [x] Add-item flow: camera/library → background removal → upload
- [x] `tag-item` edge function + provider adapter + review card
- [x] Batch add with background tagging queue
- [x] Closet grid with filters (category, color, season, status) and search
- [x] Item detail: edit tags, set status
- [x] Manual outfit builder; wear log calendar view
- **Gate (passed):** whole closet entered, tags reviewed.

### M1.5 · Import by URL  ✅ done 2026-11-29
- [x] `import-url` edge function: fetch product page (SSRF-guarded), read JSON-LD / Open Graph (image, name, brand, price), save the product image as a draft, tag it with the page details as hints → review queue
- [x] "Import from a product link" on the Add screen; review card prefilled with page price, link and brand
- [x] Fallback when a site blocks bots or has no usable image: tell the user to save the image and add it as a photo
- **Gate (passed):** importing from the shops I actually buy from works, or fails with a clear message.

### M2 · Daily outfit pick  ← **current**
- [ ] Profile settings: home location, °F, warmth offset
- [ ] Open-Meteo client
- [ ] Candidate generator + scoring, with unit tests for weather rules
- [ ] `rankOutfits()` + ID validation
- [ ] `pg_cron` job + Web Push (VAPID, per-device subscriptions)
- [ ] Today screen with feedback actions
- **Gate:** two weeks of daily use; most picks worn as-is or with one swap.

### M3 · Trip packing
- [ ] Trip form + geocoding
- [ ] Forecast vs historical weather
- [ ] `planTrip()` + coverage validation
- [ ] Day-by-day view + packing checklist + re-plan
- **Gate:** used to pack a real trip.

### M4 · Stats + backup
- [ ] Stats: cost per wear, most/least worn, never worn in 90 days
- [ ] Weekly backup export (photos + JSON)

## Repo layout (suggested)

```
/
├── CLAUDE.md
├── web/                      # Vite React PWA
│   ├── src/
│   │   ├── features/closet/  # items, intake, review card
│   │   ├── features/outfits/
│   │   ├── features/today/   # daily pick (M2)
│   │   ├── features/trips/   # (M3)
│   │   ├── lib/supabase.ts
│   │   └── lib/bgremoval.ts
│   └── vite.config.ts
└── supabase/
    ├── migrations/
    └── functions/
        ├── _shared/ai/       # provider adapter + schemas
        ├── tag-item/
        ├── import-url/
        ├── daily-pick/       # cron / generate / test-push; deploy with --no-verify-jwt
        ├── geocode/
        └── plan-trip/
```

## Conventions

- TypeScript strict mode everywhere; zod for all external data (AI responses, Open-Meteo, URL imports).
- Schema changes only via `supabase/migrations`; apply with `npx supabase db push --remote --workdir ..` from `web/`, then `npm run gen:types`. (Supabase CLI v3 targets a local Docker stack unless given `--remote`.)
- Secrets only in Supabase function env / `.env.local` (gitignored). Never commit keys.
- Small, focused commits; one milestone task per PR/branch where practical.
- Unit-test the pure logic (filtering, scoring, trip slot math); don't mock-test UI.

## Env vars

```
# web/.env.local (and Cloudflare build variables)
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
VITE_VAPID_PUBLIC_KEY=        # from _shared/push_keygen.ts

# supabase functions secrets (supabase/.env.local → `supabase secrets set --env-file`)
AI_PROVIDER=anthropic
AI_API_KEY=
AI_MODEL_FAST=claude-haiku-5-5
AI_MODEL_STRONG=claude-opus-5-5
VAPID_KEYS_JSON=              # JWK pair from _shared/push_keygen.ts
VAPID_SUBJECT=mailto:
CRON_SECRET=                  # also stored in Vault as 'cron_secret' for the pg_cron job
```

