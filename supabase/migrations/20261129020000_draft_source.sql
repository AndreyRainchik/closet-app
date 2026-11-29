-- M1.5 · URL import: remember where a draft came from.
-- source: product details read from the page (name, brand, price, currency, images, …).
alter table public.intake_drafts add column source_url text;
alter table public.intake_drafts add column source jsonb;
-- Table grants from 20261129010000_explicit_grants.sql already cover new columns.
