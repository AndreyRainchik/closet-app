-- M1 · Intake queue, AI call log, and a fixed tag vocabulary on items.
-- Keep the vocabulary in sync with supabase/functions/_shared/vocab.ts.

-- ---------------------------------------------------------------------------
-- items: display name + vocabulary checks
-- ---------------------------------------------------------------------------

alter table public.items add column name text;

-- Category doubles as the outfit slot the item fills.
alter table public.items add constraint items_category_check
  check (category in ('top', 'bottom', 'one_piece', 'outer', 'shoes', 'accessory'));

alter table public.items add constraint items_colors_check
  check (colors <@ array[
    'black', 'white', 'gray', 'cream', 'beige', 'brown', 'navy', 'blue', 'light_blue', 'teal',
    'green', 'olive', 'yellow', 'orange', 'red', 'burgundy', 'pink', 'purple', 'gold', 'silver',
    'multicolor'
  ]);

alter table public.items add constraint items_pattern_check
  check (pattern is null or pattern in (
    'solid', 'striped', 'plaid', 'checked', 'floral', 'polka_dot', 'graphic', 'print',
    'animal', 'camo', 'colorblock', 'other'
  ));

-- ---------------------------------------------------------------------------
-- intake_drafts: photos uploaded and waiting for (or done with) AI tagging and review.
-- The id is generated on the device and reused as the item id on save, so storage
-- paths ("<user_id>/<id>.jpg") never need renaming.
-- ---------------------------------------------------------------------------

create type public.draft_status as enum ('pending', 'tagging', 'ready', 'error');

create table public.intake_drafts (
  id          uuid primary key,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  photo_path  text not null,
  cutout_path text,
  status      public.draft_status not null default 'pending',
  tags        jsonb,
  ai_meta     jsonb,
  error       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index intake_drafts_user_idx on public.intake_drafts (user_id, created_at);

create trigger intake_drafts_updated_at before update on public.intake_drafts
  for each row execute function public.set_updated_at();

alter table public.intake_drafts enable row level security;

create policy "intake_drafts: owner all" on public.intake_drafts
  for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- ai_log: one row per LLM call (tokens + raw response). Written by edge functions
-- with the service role; users can read their own rows.
-- ---------------------------------------------------------------------------

create table public.ai_log (
  id            bigint generated always as identity primary key,
  user_id       uuid not null references auth.users (id) on delete cascade,
  fn            text not null,
  provider      text not null,
  model         text not null,
  input_tokens  int,
  output_tokens int,
  duration_ms   int,
  request       jsonb,
  response      jsonb,
  error         text,
  created_at    timestamptz not null default now()
);

create index ai_log_user_created_idx on public.ai_log (user_id, created_at desc);

alter table public.ai_log enable row level security;

create policy "ai_log: owner select" on public.ai_log
  for select to authenticated using ((select auth.uid()) = user_id);

revoke all on public.intake_drafts, public.ai_log from anon;
