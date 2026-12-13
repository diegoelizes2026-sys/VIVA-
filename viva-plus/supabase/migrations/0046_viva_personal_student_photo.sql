-- Foto do aluno na ficha do personal (para reconhecer cada aluno na lista). Fotos PRIVADAS:
-- ficam numa pasta do personal e só ele consegue abrir (link temporário assinado).

alter table public.viva_pt_students add column if not exists photo_path text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'viva_pt_students_photo_check') then
    alter table public.viva_pt_students add constraint viva_pt_students_photo_check
      check (photo_path is null or (char_length(photo_path) <= 300 and split_part(photo_path, '/', 1) = trainer_id::text));
  end if;
end $$;
grant insert (photo_path), update (photo_path) on public.viva_pt_students to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('viva-pt-students', 'viva-pt-students', false, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = false, file_size_limit = 2097152, allowed_mime_types = array['image/jpeg','image/png','image/webp'];
drop policy if exists viva_pt_students_photo_upload on storage.objects;
create policy viva_pt_students_photo_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'viva-pt-students' and (storage.foldername(name))[1] = (select auth.uid())::text and public.viva_is_trainer());
drop policy if exists viva_pt_students_photo_select on storage.objects;
create policy viva_pt_students_photo_select on storage.objects for select to authenticated
  using (bucket_id = 'viva-pt-students' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists viva_pt_students_photo_delete on storage.objects;
create policy viva_pt_students_photo_delete on storage.objects for delete to authenticated
  using (bucket_id = 'viva-pt-students' and (storage.foldername(name))[1] = (select auth.uid())::text);
