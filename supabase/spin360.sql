-- 360° product photos: a public bucket anyone can view; only staff can upload, replace or delete. Safe to re-run.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('spin360', 'spin360', true, 2097152, array['image/jpeg', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = 2097152, allowed_mime_types = array['image/jpeg', 'image/webp'];

drop policy if exists "spin360 staff insert" on storage.objects;
drop policy if exists "spin360 staff update" on storage.objects;
drop policy if exists "spin360 staff delete" on storage.objects;
drop policy if exists "spin360 staff read" on storage.objects;
create policy "spin360 staff insert" on storage.objects for insert to authenticated with check (bucket_id = 'spin360' and public.is_staff());
create policy "spin360 staff update" on storage.objects for update to authenticated using (bucket_id = 'spin360' and public.is_staff());
create policy "spin360 staff delete" on storage.objects for delete to authenticated using (bucket_id = 'spin360' and public.is_staff());
create policy "spin360 staff read" on storage.objects for select to authenticated using (bucket_id = 'spin360' and public.is_staff());
