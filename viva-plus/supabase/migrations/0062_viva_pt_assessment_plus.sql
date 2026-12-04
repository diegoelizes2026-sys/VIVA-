-- Etapa 5 — Avaliação física: consentimento para dados de saúde, avaliação postural e fotos de evolução.
-- As medidas que já existem continuam funcionando como antes; as fotos (dado sensível) exigem consentimento.

-- 1) Consentimento do aluno para o personal registrar dados de saúde e fotos de evolução.
alter table public.viva_pt_students add column if not exists health_consent_at timestamptz;
alter table public.viva_pt_students add column if not exists health_consent_by text check (health_consent_by is null or health_consent_by in ('aluno','personal'));

-- O próprio aluno autoriza (ou retira) no app.
create or replace function public.viva_pt_student_consent(p_link uuid, p_give boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.viva_pt_is_my_link(p_link) then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.viva_pt_students set health_consent_at = case when p_give then now() end, health_consent_by = case when p_give then 'aluno' end, updated_at = now() where id = p_link;
  return jsonb_build_object('ok', true, 'consent', p_give);
end $$;
revoke all on function public.viva_pt_student_consent(uuid, boolean) from public, anon;
grant execute on function public.viva_pt_student_consent(uuid, boolean) to authenticated;

-- O personal registra a autorização dada pessoalmente (aluno sem app, por exemplo). Não pode retirar a do aluno.
create or replace function public.viva_pt_record_consent(p_link uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.viva_pt_owns_link(p_link) then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.viva_pt_students set health_consent_at = coalesce(health_consent_at, now()), health_consent_by = coalesce(health_consent_by, 'personal'), updated_at = now() where id = p_link;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.viva_pt_record_consent(uuid) from public, anon;
grant execute on function public.viva_pt_record_consent(uuid) to authenticated;

create or replace function public.viva_pt_has_consent(p_link uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.viva_pt_students where id = p_link and health_consent_at is not null);
$$;
revoke all on function public.viva_pt_has_consent(uuid) from public, anon;
grant execute on function public.viva_pt_has_consent(uuid) to authenticated;

-- O aluno vê no perfil se autorizou.
create or replace function public.viva_pt_my_profile(p_link uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', s.name, 'goal', s.goal, 'level', s.level, 'weekly_days', s.weekly_days, 'birth_date', s.birth_date,
    'height_cm', s.height_cm, 'start_on', s.start_on, 'created_at', s.created_at, 'linked_at', s.linked_at,
    'experimental_until', s.experimental_until, 'monthly_fee_cents', s.monthly_fee_cents, 'due_day', s.due_day,
    'health_consent_at', s.health_consent_at, 'health_consent_by', s.health_consent_by)
  from public.viva_pt_students s where s.id = p_link and s.student_id = auth.uid() and s.status = 'active';
$$;

-- 2) Avaliação postural na própria avaliação física.
alter table public.viva_pt_assessments add column if not exists posture text[] not null default '{}';
alter table public.viva_pt_assessments add column if not exists posture_notes text check (posture_notes is null or char_length(posture_notes) <= 600);
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'viva_pt_assessments_posture_check') then
    alter table public.viva_pt_assessments add constraint viva_pt_assessments_posture_check check (posture <@ array[
      'cabeca_anteriorizada','ombros_protusos','ombros_desnivelados','hipercifose','hiperlordose','retificacao_lombar','escoliose',
      'pelve_desnivelada','joelho_valgo','joelho_varo','joelho_hiperestendido','pe_plano','pe_cavo']::text[]);
  end if;
end $$;

-- 3) Fotos de evolução (privadas): o personal envia com o consentimento do aluno; o aluno vê as dele.
create table if not exists public.viva_pt_progress_photos (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  student_link_id uuid not null references public.viva_pt_students(id) on delete cascade,
  assessment_id uuid references public.viva_pt_assessments(id) on delete set null,
  pose text not null check (pose in ('frente','lado','costas','outra')),
  path text not null unique check (char_length(path) <= 400 and split_part(path, '/', 1) = trainer_id::text and split_part(path, '/', 2) = student_link_id::text),
  taken_on date not null default ((now() at time zone 'America/Fortaleza')::date),
  created_at timestamptz not null default now()
);
create index if not exists viva_pt_progress_photos_link on public.viva_pt_progress_photos(student_link_id, taken_on desc);
alter table public.viva_pt_progress_photos enable row level security;
drop policy if exists viva_pt_progress_photos_trainer on public.viva_pt_progress_photos;
create policy viva_pt_progress_photos_trainer on public.viva_pt_progress_photos for select to authenticated
  using ((select auth.uid()) = trainer_id and public.viva_pt_owns_link(student_link_id));
drop policy if exists viva_pt_progress_photos_insert on public.viva_pt_progress_photos;
create policy viva_pt_progress_photos_insert on public.viva_pt_progress_photos for insert to authenticated
  with check ((select auth.uid()) = trainer_id and public.viva_pt_owns_link(student_link_id) and public.viva_pt_has_consent(student_link_id));
drop policy if exists viva_pt_progress_photos_delete on public.viva_pt_progress_photos;
create policy viva_pt_progress_photos_delete on public.viva_pt_progress_photos for delete to authenticated
  using ((select auth.uid()) = trainer_id and public.viva_pt_owns_link(student_link_id));
drop policy if exists viva_pt_progress_photos_student on public.viva_pt_progress_photos;
create policy viva_pt_progress_photos_student on public.viva_pt_progress_photos for select to authenticated
  using (public.viva_pt_is_my_link(student_link_id));
revoke all on public.viva_pt_progress_photos from anon, authenticated;
grant select, delete on public.viva_pt_progress_photos to authenticated;
grant insert (student_link_id, assessment_id, pose, path, taken_on) on public.viva_pt_progress_photos to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('viva-pt-progress', 'viva-pt-progress', false, 8388608, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = false, file_size_limit = 8388608, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists viva_pt_progress_upload on storage.objects;
create policy viva_pt_progress_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'viva-pt-progress' and (storage.foldername(name))[1] = (select auth.uid())::text
    and public.viva_is_trainer() and public.viva_pt_owns_link(public.viva_pt_file_link(name)) and public.viva_pt_has_consent(public.viva_pt_file_link(name)));
drop policy if exists viva_pt_progress_select on storage.objects;
create policy viva_pt_progress_select on storage.objects for select to authenticated
  using (bucket_id = 'viva-pt-progress' and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or exists (select 1 from public.viva_pt_progress_photos f where f.path = objects.name and public.viva_pt_is_my_link(f.student_link_id))));
drop policy if exists viva_pt_progress_delete on storage.objects;
create policy viva_pt_progress_delete on storage.objects for delete to authenticated
  using (bucket_id = 'viva-pt-progress' and (storage.foldername(name))[1] = (select auth.uid())::text);
