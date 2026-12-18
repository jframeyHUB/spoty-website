-- SPOTY: limits that stop people abusing photo uploads and profile photos.
-- Run once in Supabase: SQL Editor -> New query -> paste this whole file -> Run.

-- 1. Photos: 1 MB max (the app saves a 512px JPEG, about 100 KB), JPEG/PNG/WebP only.
update storage.buckets set file_size_limit = 1048576, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id = 'avatars';

-- 2. One photo per member: uploads may only be "<your id>/avatar.jpg", replaced each time.
--    Stops anyone filling the storage with thousands of files.
drop policy if exists "avatars own upload" on storage.objects;
drop policy if exists "avatars own update" on storage.objects;
create policy "avatars own upload" on storage.objects for insert
  with check (bucket_id = 'avatars' and name = auth.uid()::text || '/avatar.jpg');
create policy "avatars own update" on storage.objects for update
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'avatars' and name = auth.uid()::text || '/avatar.jpg');

-- 3. A profile photo must be a SPOTY-hosted photo, not any link on the internet
--    (stops huge images, tracking pixels and offensive images hosted elsewhere).
alter table public.profiles drop constraint if exists profiles_photo_url_check;
alter table public.profiles add constraint profiles_photo_url_check check (
  photo_url is null
  or photo_url ~ '^https://[a-z0-9]+\.supabase\.co/storage/v1/object/public/avatars/[0-9a-f-]{36}/[A-Za-z0-9._-]+(\?v=[0-9]+)?$'
);
