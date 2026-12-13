-- Painel do Personal, parte 2: vídeos dos exercícios gravados pelo personal, avaliações físicas
-- e feedback do aluno depois de cada treino (com resposta do personal).

-- 1) Ajudante: o personal é de um aluno ativo meu? (para o aluno ver os vídeos do personal dele)
create or replace function public.viva_pt_is_my_trainer(p_trainer uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.viva_pt_students where trainer_id = p_trainer and student_id = auth.uid() and status = 'active');
$$;
revoke all on function public.viva_pt_is_my_trainer(uuid) from public, anon;
grant execute on function public.viva_pt_is_my_trainer(uuid) to authenticated;

-- 2) Vídeos do personal: um por exercício (pelo nome), vale para todos os alunos que têm esse exercício.
create table if not exists public.viva_pt_videos (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references auth.users(id) on delete cascade,
  exercise_key text not null check (char_length(exercise_key) between 1 and 80),
  title text not null check (char_length(title) between 1 and 80),
  storage_path text check (storage_path is null or char_length(storage_path) <= 300),
  external_url text check (external_url is null or (char_length(external_url) <= 500 and external_url ~ '^https://')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (trainer_id, exercise_key),
  check (storage_path is not null or external_url is not null)
);
alter table public.viva_pt_videos enable row level security;
drop policy if exists viva_pt_videos_trainer on public.viva_pt_videos;
create policy viva_pt_videos_trainer on public.viva_pt_videos for all to authenticated
  using ((select auth.uid()) = trainer_id)
  with check ((select auth.uid()) = trainer_id and public.viva_is_trainer()
    and (storage_path is null or split_part(storage_path, '/', 1) = (select auth.uid())::text));
drop policy if exists viva_pt_videos_student on public.viva_pt_videos;
create policy viva_pt_videos_student on public.viva_pt_videos for select to authenticated
  using (public.viva_pt_is_my_trainer(trainer_id));
revoke all on public.viva_pt_videos from anon, authenticated;
grant select, insert, update, delete on public.viva_pt_videos to authenticated;

-- Arquivos dos vídeos: o personal envia direto do celular para a pasta dele (até 50 MB por vídeo).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('viva-pt-videos', 'viva-pt-videos', true, 52428800, array['video/mp4','video/quicktime','video/webm','video/3gpp'])
on conflict (id) do update set public = true, file_size_limit = 52428800, allowed_mime_types = array['video/mp4','video/quicktime','video/webm','video/3gpp'];
drop policy if exists viva_pt_videos_upload on storage.objects;
create policy viva_pt_videos_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'viva-pt-videos' and (storage.foldername(name))[1] = (select auth.uid())::text and public.viva_is_trainer());
drop policy if exists viva_pt_videos_owner_select on storage.objects;
create policy viva_pt_videos_owner_select on storage.objects for select to authenticated
  using (bucket_id = 'viva-pt-videos' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists viva_pt_videos_owner_delete on storage.objects;
create policy viva_pt_videos_owner_delete on storage.objects for delete to authenticated
  using (bucket_id = 'viva-pt-videos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- 3) Avaliações físicas feitas pelo personal (o aluno vê as dele e a evolução).
create table if not exists public.viva_pt_assessments (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references auth.users(id) on delete cascade,
  student_link_id uuid not null references public.viva_pt_students(id) on delete cascade,
  assessed_on date not null default ((now() at time zone 'America/Fortaleza')::date),
  weight_kg numeric(5,1) check (weight_kg is null or weight_kg between 20 and 400),
  height_cm numeric(5,1) check (height_cm is null or height_cm between 80 and 250),
  body_fat_pct numeric(4,1) check (body_fat_pct is null or body_fat_pct between 2 and 70),
  muscle_kg numeric(5,1) check (muscle_kg is null or muscle_kg between 5 and 150),
  chest_cm numeric(5,1) check (chest_cm is null or chest_cm between 30 and 250),
  waist_cm numeric(5,1) check (waist_cm is null or waist_cm between 30 and 250),
  abdomen_cm numeric(5,1) check (abdomen_cm is null or abdomen_cm between 30 and 250),
  hip_cm numeric(5,1) check (hip_cm is null or hip_cm between 30 and 250),
  arm_cm numeric(5,1) check (arm_cm is null or arm_cm between 10 and 80),
  thigh_cm numeric(5,1) check (thigh_cm is null or thigh_cm between 20 and 120),
  calf_cm numeric(5,1) check (calf_cm is null or calf_cm between 15 and 80),
  resting_hr smallint check (resting_hr is null or resting_hr between 30 and 220),
  notes text check (notes is null or char_length(notes) <= 1000),
  created_at timestamptz not null default now()
);
create index if not exists viva_pt_assessments_link on public.viva_pt_assessments(student_link_id, assessed_on desc);
alter table public.viva_pt_assessments enable row level security;
drop policy if exists viva_pt_assessments_trainer on public.viva_pt_assessments;
create policy viva_pt_assessments_trainer on public.viva_pt_assessments for all to authenticated
  using ((select auth.uid()) = trainer_id)
  with check ((select auth.uid()) = trainer_id and public.viva_pt_owns_link(student_link_id));
drop policy if exists viva_pt_assessments_student on public.viva_pt_assessments;
create policy viva_pt_assessments_student on public.viva_pt_assessments for select to authenticated
  using (public.viva_pt_is_my_link(student_link_id));
revoke all on public.viva_pt_assessments from anon, authenticated;
grant select, insert, update, delete on public.viva_pt_assessments to authenticated;

-- 4) Feedback do treino: o aluno conta como foi; o personal responde.
alter table public.viva_pt_checkins add column if not exists feeling text;
alter table public.viva_pt_checkins add column if not exists pain boolean not null default false;
alter table public.viva_pt_checkins add column if not exists comment text;
alter table public.viva_pt_checkins add column if not exists feedback_at timestamptz;
alter table public.viva_pt_checkins add column if not exists reply text;
alter table public.viva_pt_checkins add column if not exists replied_at timestamptz;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'viva_pt_checkins_feeling_check') then
    alter table public.viva_pt_checkins add constraint viva_pt_checkins_feeling_check check (feeling is null or feeling in ('facil','ideal','dificil'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'viva_pt_checkins_comment_check') then
    alter table public.viva_pt_checkins add constraint viva_pt_checkins_comment_check check (comment is null or char_length(comment) <= 500);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'viva_pt_checkins_reply_check') then
    alter table public.viva_pt_checkins add constraint viva_pt_checkins_reply_check check (reply is null or char_length(reply) <= 500);
  end if;
end $$;
create index if not exists viva_pt_checkins_feedback on public.viva_pt_checkins(trainer_id, feedback_at desc) where feedback_at is not null;

-- Check-in agora devolve o id (para o aluno mandar o feedback em seguida).
create or replace function public.viva_pt_checkin(p_workout uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_w record; v_today date := (now() at time zone 'America/Fortaleza')::date; v_id uuid;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  select w.id, w.name, r.trainer_id, r.student_link_id into v_w
    from public.viva_pt_workouts w join public.viva_pt_routines r on r.id = w.routine_id
    join public.viva_pt_students s on s.id = r.student_link_id
    where w.id = p_workout and not r.archived and s.student_id = v_uid and s.status = 'active';
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  select id into v_id from public.viva_pt_checkins where student_link_id = v_w.student_link_id and workout_id = v_w.id and done_on = v_today limit 1;
  if v_id is not null then return jsonb_build_object('ok', true, 'already', true, 'checkin_id', v_id); end if;
  insert into public.viva_pt_checkins(trainer_id, student_link_id, workout_id, workout_name, done_on, source)
  values (v_w.trainer_id, v_w.student_link_id, v_w.id, v_w.name, v_today, 'aluno') returning id into v_id;
  return jsonb_build_object('ok', true, 'already', false, 'checkin_id', v_id);
end $$;
revoke all on function public.viva_pt_checkin(uuid) from public, anon;
grant execute on function public.viva_pt_checkin(uuid) to authenticated;

create or replace function public.viva_pt_feedback(p_checkin uuid, p_feeling text, p_pain boolean, p_comment text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  if p_feeling is not null and p_feeling not in ('facil','ideal','dificil') then raise exception 'invalid_feeling' using errcode = 'P0001'; end if;
  update public.viva_pt_checkins c set feeling = p_feeling, pain = coalesce(p_pain, false),
      comment = nullif(left(btrim(coalesce(p_comment, '')), 500), ''), feedback_at = now()
    where c.id = p_checkin and c.source = 'aluno'
      and exists (select 1 from public.viva_pt_students s where s.id = c.student_link_id and s.student_id = v_uid and s.status = 'active');
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.viva_pt_feedback(uuid, text, boolean, text) from public, anon;
grant execute on function public.viva_pt_feedback(uuid, text, boolean, text) to authenticated;

create or replace function public.viva_pt_reply(p_checkin uuid, p_reply text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_text text := nullif(left(btrim(coalesce(p_reply, '')), 500), '');
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  update public.viva_pt_checkins set reply = v_text, replied_at = case when v_text is null then null else now() end
    where id = p_checkin and trainer_id = v_uid;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.viva_pt_reply(uuid, text) from public, anon;
grant execute on function public.viva_pt_reply(uuid, text) to authenticated;
