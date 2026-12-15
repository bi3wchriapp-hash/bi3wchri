-- 012 · Let people really delete their own ad photos.
-- Supabase Storage only deletes a file when the person may also SELECT (see) it.
-- Without this rule, deleting an ad, removing a photo while editing, or deleting the account
-- silently left the photos in storage. People can only see the rows of files in their own folder;
-- the photos stay public to everyone through their normal links, as before.
drop policy if exists "photos: owner read" on storage.objects;
create policy "photos: owner read" on storage.objects
  for select to authenticated
  using (bucket_id = 'ad-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
