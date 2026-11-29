-- Small JPEG thumbnails (≈384px, flattened on the tile color) for grids, outfits and Today.
-- Made on the device at intake; existing items are backfilled by the app.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('thumbs', 'thumbs', false, 1024 * 1024, array['image/jpeg'])
on conflict (id) do nothing;

create policy "thumbs: owner select" on storage.objects
  for select to authenticated
  using (bucket_id = 'thumbs' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "thumbs: owner insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'thumbs' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "thumbs: owner update" on storage.objects
  for update to authenticated
  using (bucket_id = 'thumbs' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'thumbs' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "thumbs: owner delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'thumbs' and (storage.foldername(name))[1] = (select auth.uid())::text);

alter table public.items add column thumb_path text;
alter table public.intake_drafts add column thumb_path text;
-- Existing table grants cover the new columns.
