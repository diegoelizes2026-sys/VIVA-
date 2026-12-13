-- Etapa 2 — Gestão completa de alunos: período experimental e documentos do aluno.
-- Não muda o status (ativo/inativo) nem as regras que já usam "ativo": o aluno experimental continua ativo
-- (vê os treinos e conta no limite do plano) e ganha só a data em que o período experimental termina.
-- "Inadimplente" não é guardado: o painel calcula pelas mensalidades vencidas e não pagas.

-- 1) Período experimental.
alter table public.viva_pt_students add column if not exists experimental_until date;
grant insert (experimental_until), update (experimental_until) on public.viva_pt_students to authenticated;

-- 2) Documentos e arquivos do aluno. Privados: o personal vê os dele; o aluno só vê os que o personal marcar como compartilhados.
create table if not exists public.viva_pt_student_files (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  student_link_id uuid not null references public.viva_pt_students(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  path text not null unique check (char_length(path) <= 400 and split_part(path, '/', 1) = trainer_id::text and split_part(path, '/', 2) = student_link_id::text),
  mime text check (mime is null or char_length(mime) <= 120),
  size_bytes integer check (size_bytes is null or size_bytes between 1 and 10485760),
  shared_with_student boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists viva_pt_student_files_link on public.viva_pt_student_files(student_link_id, created_at desc);
alter table public.viva_pt_student_files enable row level security;
drop policy if exists viva_pt_student_files_trainer on public.viva_pt_student_files;
create policy viva_pt_student_files_trainer on public.viva_pt_student_files for all to authenticated
  using ((select auth.uid()) = trainer_id and public.viva_pt_owns_link(student_link_id))
  with check ((select auth.uid()) = trainer_id and public.viva_pt_owns_link(student_link_id));
drop policy if exists viva_pt_student_files_student on public.viva_pt_student_files;
create policy viva_pt_student_files_student on public.viva_pt_student_files for select to authenticated
  using (shared_with_student and public.viva_pt_is_my_link(student_link_id));
revoke all on public.viva_pt_student_files from anon, authenticated;
grant select, delete on public.viva_pt_student_files to authenticated;
grant insert (student_link_id, name, path, mime, size_bytes, shared_with_student) on public.viva_pt_student_files to authenticated;
grant update (name, shared_with_student) on public.viva_pt_student_files to authenticated;

-- Arquivos no Storage: pasta <personal>/<aluno>/... , até 10 MB, PDF, imagens e documentos do Office.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('viva-pt-files', 'viva-pt-files', false, 10485760, array['application/pdf','image/jpeg','image/png','image/webp',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
on conflict (id) do update set public = false, file_size_limit = 10485760, allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.viva_pt_file_link(p_name text)
returns uuid language sql immutable set search_path = '' as $$
  select case when split_part(p_name, '/', 2) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then split_part(p_name, '/', 2)::uuid end;
$$;

drop policy if exists viva_pt_files_upload on storage.objects;
create policy viva_pt_files_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'viva-pt-files' and (storage.foldername(name))[1] = (select auth.uid())::text
    and public.viva_is_trainer() and public.viva_pt_owns_link(public.viva_pt_file_link(name)));
drop policy if exists viva_pt_files_select on storage.objects;
create policy viva_pt_files_select on storage.objects for select to authenticated
  using (bucket_id = 'viva-pt-files' and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or exists (select 1 from public.viva_pt_student_files f where f.path = objects.name and f.shared_with_student and public.viva_pt_is_my_link(f.student_link_id))));
drop policy if exists viva_pt_files_delete on storage.objects;
create policy viva_pt_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'viva-pt-files' and (storage.foldername(name))[1] = (select auth.uid())::text);
