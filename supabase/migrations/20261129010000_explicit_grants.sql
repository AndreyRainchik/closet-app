-- Explicit Data API grants.
-- This project does not auto-expose new public tables to the API roles, so every table needs
-- GRANTs in addition to RLS. RLS still decides which rows; these decide whether the role can
-- touch the table at all. `anon` gets nothing: every table requires a signed-in user.
-- Any new table must add its own grants in the migration that creates it.

grant usage on schema public to authenticated, service_role;

grant select, insert, update, delete on
  public.items,
  public.outfits,
  public.outfit_items,
  public.wear_log,
  public.daily_picks,
  public.trips,
  public.packing_items,
  public.intake_drafts
to authenticated;

-- Profile rows are created by the sign-up trigger and never deleted by the user.
grant select, update on public.profile to authenticated;

-- ai_log is written only by edge functions (service role); users can read their own rows.
grant select on public.ai_log to authenticated;

-- Edge functions use the service role (bypasses RLS) for writes users may not make.
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
