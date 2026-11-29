-- M2 · Let users turn off automatic morning picks. When off, the cron run skips them (no picks,
-- no notification) and the Today screen offers a button to make picks on demand.
alter table public.profile add column auto_pick boolean not null default true;
-- Existing table grants cover the new column.
