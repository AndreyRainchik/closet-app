-- M0 · Initial schema: every table in the data model, with RLS.
--
-- Ownership rules:
--   * Every table has user_id (defaults to auth.uid() so the client can omit it).
--   * Cross-table references use composite foreign keys on (id, user_id), so a row
--     can never point at another user's outfit / item / trip, even via the service role.
--   * RLS: a signed-in user can only see and change their own rows.

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------

create type public.item_status as enum ('available', 'laundry', 'stored', 'retired');
create type public.outfit_source as enum ('manual', 'daily', 'trip');
create type public.outfit_slot as enum ('top', 'bottom', 'one_piece', 'outer', 'shoes', 'accessory');
create type public.pick_feedback as enum ('liked', 'skipped', 'worn', 'swapped');
create type public.units as enum ('imperial', 'metric');

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- profile (one row per user, created automatically on sign-up)
-- ---------------------------------------------------------------------------

create table public.profile (
  user_id       uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  home_lat      double precision check (home_lat between -90 and 90),
  home_lon      double precision check (home_lon between -180 and 180),
  units         public.units not null default 'imperial',
  -- Positive = runs cold (wants warmer clothes), negative = runs warm. In warmth-scale steps.
  warmth_offset smallint not null default 0 check (warmth_offset between -2 and 2),
  style_notes   text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create trigger profile_updated_at before update on public.profile
  for each row execute function public.set_updated_at();

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profile (user_id) values (new.id) on conflict do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- items
-- ---------------------------------------------------------------------------

create table public.items (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Storage object paths ("<user_id>/<file>") in the originals / cutouts buckets.
  -- Buckets are private: resolve with createSignedUrl() on the client.
  photo_url     text,
  cutout_url    text,
  category      text not null,
  subcategory   text,
  colors        text[] not null default '{}',
  pattern       text,
  material      text,
  warmth        smallint not null check (warmth between 1 and 5),
  formality     smallint not null check (formality between 1 and 5),
  seasons       text[] not null default '{}'
                check (seasons <@ array['spring', 'summer', 'fall', 'winter']),
  waterproof    boolean not null default false,
  status        public.item_status not null default 'available',
  brand         text,
  size          text,
  price         numeric(10, 2) check (price >= 0),
  purchase_date date,
  source_url    text,
  ai_raw        jsonb,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (id, user_id)
);

create index items_user_status_idx on public.items (user_id, status);
create index items_user_category_idx on public.items (user_id, category);

create trigger items_updated_at before update on public.items
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- outfits + outfit_items
-- ---------------------------------------------------------------------------

create table public.outfits (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name          text,
  source        public.outfit_source not null default 'manual',
  occasion      text,
  canvas_layout jsonb,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (id, user_id)
);

create index outfits_user_idx on public.outfits (user_id, created_at desc);

create trigger outfits_updated_at before update on public.outfits
  for each row execute function public.set_updated_at();

create table public.outfit_items (
  outfit_id  uuid not null,
  item_id    uuid not null,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  slot       public.outfit_slot not null,
  created_at timestamptz not null default now(),
  primary key (outfit_id, item_id),
  foreign key (outfit_id, user_id) references public.outfits (id, user_id) on delete cascade,
  foreign key (item_id, user_id) references public.items (id, user_id) on delete cascade
);

create index outfit_items_item_idx on public.outfit_items (item_id);
create index outfit_items_user_idx on public.outfit_items (user_id);

-- ---------------------------------------------------------------------------
-- wear_log
-- ---------------------------------------------------------------------------

create table public.wear_log (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date       date not null,
  outfit_id  uuid,
  item_ids   uuid[] not null default '{}',
  weather    jsonb,
  created_at timestamptz not null default now(),
  foreign key (outfit_id, user_id) references public.outfits (id, user_id)
    on delete set null (outfit_id)
);

create index wear_log_user_date_idx on public.wear_log (user_id, date desc);
create index wear_log_item_ids_idx on public.wear_log using gin (item_ids);

-- item_ids is an array, so it can't carry a foreign key: check ownership in a trigger.
create function public.check_wear_log_items()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if exists (
    select 1
    from unnest(new.item_ids) as t(item_id)
    where not exists (
      select 1 from public.items i where i.id = t.item_id and i.user_id = new.user_id
    )
  ) then
    raise exception 'wear_log.item_ids contains an item that does not exist or belongs to another user'
      using errcode = '23503';
  end if;
  return new;
end;
$$;

create trigger wear_log_check_items before insert or update of item_ids, user_id on public.wear_log
  for each row execute function public.check_wear_log_items();

-- ---------------------------------------------------------------------------
-- daily_picks
-- ---------------------------------------------------------------------------

create table public.daily_picks (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date             date not null,
  candidates       jsonb not null default '[]',
  chosen_outfit_id uuid,
  feedback         public.pick_feedback,
  reason           text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (user_id, date),
  foreign key (chosen_outfit_id, user_id) references public.outfits (id, user_id)
    on delete set null (chosen_outfit_id)
);

create trigger daily_picks_updated_at before update on public.daily_picks
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- trips + packing_items
-- ---------------------------------------------------------------------------

create table public.trips (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null default auth.uid() references auth.users (id) on delete cascade,
  destination       text not null,
  lat               double precision check (lat between -90 and 90),
  lon               double precision check (lon between -180 and 180),
  start_date        date not null,
  end_date          date not null,
  activities        text[] not null default '{}',
  laundry_available boolean not null default false,
  weather_summary   jsonb,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (id, user_id),
  check (end_date >= start_date)
);

create index trips_user_start_idx on public.trips (user_id, start_date desc);

create trigger trips_updated_at before update on public.trips
  for each row execute function public.set_updated_at();

create table public.packing_items (
  trip_id    uuid not null,
  item_id    uuid not null,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  packed     boolean not null default false,
  -- 0-based day indexes into the trip (day 0 = start_date).
  days_used  int[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (trip_id, item_id),
  foreign key (trip_id, user_id) references public.trips (id, user_id) on delete cascade,
  foreign key (item_id, user_id) references public.items (id, user_id) on delete cascade
);

create index packing_items_item_idx on public.packing_items (item_id);
create index packing_items_user_idx on public.packing_items (user_id);

create trigger packing_items_updated_at before update on public.packing_items
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Row-level security: owner-only on every table
-- ---------------------------------------------------------------------------

alter table public.profile       enable row level security;
alter table public.items         enable row level security;
alter table public.outfits       enable row level security;
alter table public.outfit_items  enable row level security;
alter table public.wear_log      enable row level security;
alter table public.daily_picks   enable row level security;
alter table public.trips         enable row level security;
alter table public.packing_items enable row level security;

-- Profile rows are created by the sign-up trigger; users may read and update theirs.
create policy "profile: owner select" on public.profile
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "profile: owner update" on public.profile
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "items: owner all" on public.items
  for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "outfits: owner all" on public.outfits
  for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "outfit_items: owner all" on public.outfit_items
  for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "wear_log: owner all" on public.wear_log
  for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "daily_picks: owner all" on public.daily_picks
  for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "trips: owner all" on public.trips
  for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "packing_items: owner all" on public.packing_items
  for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Nothing is exposed to anonymous visitors.
revoke all on all tables in schema public from anon;
