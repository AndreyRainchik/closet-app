-- M0 · Private storage buckets for item photos.
-- Object paths must start with the owner's user id: "<user_id>/<item_id>.<ext>".

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('originals', 'originals', false, 15 * 1024 * 1024,
    array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']),
  ('cutouts', 'cutouts', false, 10 * 1024 * 1024,
    array['image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "photos: owner select" on storage.objects
  for select to authenticated
  using (
    bucket_id in ('originals', 'cutouts')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "photos: owner insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id in ('originals', 'cutouts')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "photos: owner update" on storage.objects
  for update to authenticated
  using (
    bucket_id in ('originals', 'cutouts')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id in ('originals', 'cutouts')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "photos: owner delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id in ('originals', 'cutouts')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
