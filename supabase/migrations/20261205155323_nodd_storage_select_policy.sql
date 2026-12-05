-- Storage deletes need members to be able to see their team's files.
create policy "team lists media" on storage.objects for select to authenticated
  using (bucket_id = 'media' and public.is_member(((storage.foldername(name))[1])::uuid));
