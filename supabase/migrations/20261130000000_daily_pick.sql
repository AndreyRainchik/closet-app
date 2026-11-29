-- M2 · Daily outfit pick: profile settings, pick details, per-device push subscriptions.

alter table public.profile
  add column home_label      text,
  add column timezone        text not null default 'UTC',
  add column pick_time       time not null default '07:00',
  -- Target formality for everyday picks (1 lounge … 5 formal).
  add column daily_formality smallint not null default 2 check (daily_formality between 1 and 5),
  add column notify          boolean not null default true;

alter table public.daily_picks
  -- Forecast summary the picks were made for (°C, km/h, %).
  add column weather      jsonb,
  -- Which of the candidates the user acted on (0-based), if any.
  add column chosen_index smallint;

create table public.push_subscriptions (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint        text not null unique,
  p256dh          text not null,
  auth            text not null,
  user_agent      text,
  created_at      timestamptz not null default now(),
  last_success_at timestamptz
);

create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;

create policy "push_subscriptions: owner all" on public.push_subscriptions
  for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.push_subscriptions to authenticated;
grant select, insert, update, delete on public.push_subscriptions to service_role;
