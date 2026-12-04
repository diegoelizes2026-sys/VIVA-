-- Painel do Personal: o personal aprovado cadastra alunos, monta rotinas de treino com exercícios,
-- acompanha a frequência (check-ins), as cobranças e as anotações de cada aluno.
-- O aluno entra pelo link de convite e vê só os treinos que o personal liberou para ele.

-- 0) Quem pode usar o painel: personal com cadastro aprovado.
create or replace function public.viva_is_trainer()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.viva_partner_profiles where user_id = auth.uid() and status = 'approved');
$$;
revoke all on function public.viva_is_trainer() from public, anon;
grant execute on function public.viva_is_trainer() to authenticated;

-- 1) Alunos do personal (o vínculo com a conta do aluno acontece quando ele aceita o convite).
create table if not exists public.viva_pt_students (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references auth.users(id) on delete cascade,
  student_id uuid references auth.users(id) on delete set null,
  name text not null check (char_length(name) between 2 and 80),
  whatsapp text check (whatsapp is null or whatsapp ~ '^\d{10,13}$'),
  email text check (email is null or char_length(email) <= 120),
  goal text check (goal is null or char_length(goal) <= 80),
  level text check (level is null or level in ('iniciante','intermediario','avancado')),
  monthly_fee_cents integer check (monthly_fee_cents is null or monthly_fee_cents between 0 and 10000000),
  due_day smallint check (due_day is null or due_day between 1 and 31),
  notes text check (notes is null or char_length(notes) <= 5000),
  status text not null default 'active' check (status in ('active','inactive')),
  invite_code text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)),
  linked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists viva_pt_students_trainer on public.viva_pt_students(trainer_id, status);
create index if not exists viva_pt_students_student on public.viva_pt_students(student_id);
create unique index if not exists viva_pt_students_pair on public.viva_pt_students(trainer_id, student_id) where student_id is not null;
alter table public.viva_pt_students enable row level security;
drop policy if exists viva_pt_students_trainer on public.viva_pt_students;
create policy viva_pt_students_trainer on public.viva_pt_students for all to authenticated
  using ((select auth.uid()) = trainer_id)
  with check ((select auth.uid()) = trainer_id and public.viva_is_trainer());
revoke all on public.viva_pt_students from anon, authenticated;
grant select, insert, update, delete on public.viva_pt_students to authenticated;

-- Ajudantes para o aluno ver só o que é dele (security definer: não expõem as anotações do personal).
create or replace function public.viva_pt_is_my_link(p_link uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.viva_pt_students where id = p_link and student_id = auth.uid() and status = 'active');
$$;
revoke all on function public.viva_pt_is_my_link(uuid) from public, anon;
grant execute on function public.viva_pt_is_my_link(uuid) to authenticated;

create or replace function public.viva_pt_owns_link(p_link uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.viva_pt_students where id = p_link and trainer_id = auth.uid());
$$;
revoke all on function public.viva_pt_owns_link(uuid) from public, anon;
grant execute on function public.viva_pt_owns_link(uuid) to authenticated;

-- 2) Rotinas de treino (ex.: "Hipertrofia - fase 1", com período de validade).
create table if not exists public.viva_pt_routines (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references auth.users(id) on delete cascade,
  student_link_id uuid not null references public.viva_pt_students(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  goal text check (goal is null or char_length(goal) <= 80),
  level text check (level is null or level in ('iniciante','intermediario','avancado')),
  starts_on date,
  ends_on date,
  archived boolean not null default false,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_on is null or starts_on is null or ends_on >= starts_on)
);
create index if not exists viva_pt_routines_link on public.viva_pt_routines(student_link_id, archived, position);
alter table public.viva_pt_routines enable row level security;
drop policy if exists viva_pt_routines_trainer on public.viva_pt_routines;
create policy viva_pt_routines_trainer on public.viva_pt_routines for all to authenticated
  using ((select auth.uid()) = trainer_id)
  with check ((select auth.uid()) = trainer_id and public.viva_pt_owns_link(student_link_id));
drop policy if exists viva_pt_routines_student on public.viva_pt_routines;
create policy viva_pt_routines_student on public.viva_pt_routines for select to authenticated
  using (not archived and public.viva_pt_is_my_link(student_link_id));
revoke all on public.viva_pt_routines from anon, authenticated;
grant select, insert, update, delete on public.viva_pt_routines to authenticated;

create or replace function public.viva_pt_can_see_routine(p_routine uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.viva_pt_routines r join public.viva_pt_students s on s.id = r.student_link_id
    where r.id = p_routine and not r.archived and s.student_id = auth.uid() and s.status = 'active');
$$;
revoke all on function public.viva_pt_can_see_routine(uuid) from public, anon;
grant execute on function public.viva_pt_can_see_routine(uuid) to authenticated;

create or replace function public.viva_pt_owns_routine(p_routine uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.viva_pt_routines where id = p_routine and trainer_id = auth.uid());
$$;
revoke all on function public.viva_pt_owns_routine(uuid) from public, anon;
grant execute on function public.viva_pt_owns_routine(uuid) to authenticated;

-- 3) Treinos dentro da rotina (Treino A, Treino B... ou "Segunda", "Terça"...).
create table if not exists public.viva_pt_workouts (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references auth.users(id) on delete cascade,
  routine_id uuid not null references public.viva_pt_routines(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  notes text check (notes is null or char_length(notes) <= 300),
  position integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists viva_pt_workouts_routine on public.viva_pt_workouts(routine_id, position);
alter table public.viva_pt_workouts enable row level security;
drop policy if exists viva_pt_workouts_trainer on public.viva_pt_workouts;
create policy viva_pt_workouts_trainer on public.viva_pt_workouts for all to authenticated
  using ((select auth.uid()) = trainer_id)
  with check ((select auth.uid()) = trainer_id and public.viva_pt_owns_routine(routine_id));
drop policy if exists viva_pt_workouts_student on public.viva_pt_workouts;
create policy viva_pt_workouts_student on public.viva_pt_workouts for select to authenticated
  using (public.viva_pt_can_see_routine(routine_id));
revoke all on public.viva_pt_workouts from anon, authenticated;
grant select, insert, update, delete on public.viva_pt_workouts to authenticated;

create or replace function public.viva_pt_can_see_workout(p_workout uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.viva_pt_workouts w where w.id = p_workout and public.viva_pt_can_see_routine(w.routine_id));
$$;
revoke all on function public.viva_pt_can_see_workout(uuid) from public, anon;
grant execute on function public.viva_pt_can_see_workout(uuid) to authenticated;

create or replace function public.viva_pt_owns_workout(p_workout uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.viva_pt_workouts where id = p_workout and trainer_id = auth.uid());
$$;
revoke all on function public.viva_pt_owns_workout(uuid) from public, anon;
grant execute on function public.viva_pt_owns_workout(uuid) to authenticated;

-- 4) Exercícios do treino: série/repetições, carga e intervalo.
create table if not exists public.viva_pt_exercises (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references auth.users(id) on delete cascade,
  workout_id uuid not null references public.viva_pt_workouts(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  muscle text check (muscle is null or char_length(muscle) <= 40),
  sets_reps text check (sets_reps is null or char_length(sets_reps) <= 30),
  load text check (load is null or char_length(load) <= 40),
  rest_seconds integer check (rest_seconds is null or rest_seconds between 0 and 900),
  notes text check (notes is null or char_length(notes) <= 200),
  position integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists viva_pt_exercises_workout on public.viva_pt_exercises(workout_id, position);
alter table public.viva_pt_exercises enable row level security;
drop policy if exists viva_pt_exercises_trainer on public.viva_pt_exercises;
create policy viva_pt_exercises_trainer on public.viva_pt_exercises for all to authenticated
  using ((select auth.uid()) = trainer_id)
  with check ((select auth.uid()) = trainer_id and public.viva_pt_owns_workout(workout_id));
drop policy if exists viva_pt_exercises_student on public.viva_pt_exercises;
create policy viva_pt_exercises_student on public.viva_pt_exercises for select to authenticated
  using (public.viva_pt_can_see_workout(workout_id));
revoke all on public.viva_pt_exercises from anon, authenticated;
grant select, insert, update, delete on public.viva_pt_exercises to authenticated;

-- 5) Frequência: cada treino concluído (pelo aluno no app ou marcado pelo personal no presencial).
create table if not exists public.viva_pt_checkins (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references auth.users(id) on delete cascade,
  student_link_id uuid not null references public.viva_pt_students(id) on delete cascade,
  workout_id uuid references public.viva_pt_workouts(id) on delete set null,
  workout_name text check (workout_name is null or char_length(workout_name) <= 60),
  done_on date not null default ((now() at time zone 'America/Fortaleza')::date),
  source text not null default 'aluno' check (source in ('aluno','personal')),
  created_at timestamptz not null default now()
);
create index if not exists viva_pt_checkins_link on public.viva_pt_checkins(student_link_id, done_on desc);
create index if not exists viva_pt_checkins_trainer on public.viva_pt_checkins(trainer_id, done_on desc);
alter table public.viva_pt_checkins enable row level security;
drop policy if exists viva_pt_checkins_trainer on public.viva_pt_checkins;
create policy viva_pt_checkins_trainer on public.viva_pt_checkins for all to authenticated
  using ((select auth.uid()) = trainer_id)
  with check ((select auth.uid()) = trainer_id and public.viva_pt_owns_link(student_link_id) and source = 'personal');
drop policy if exists viva_pt_checkins_student on public.viva_pt_checkins;
create policy viva_pt_checkins_student on public.viva_pt_checkins for select to authenticated
  using (public.viva_pt_is_my_link(student_link_id));
revoke all on public.viva_pt_checkins from anon, authenticated;
grant select, insert, update, delete on public.viva_pt_checkins to authenticated;

-- 6) Cobranças do aluno (o personal controla o que recebeu e o que está em aberto).
create table if not exists public.viva_pt_payments (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references auth.users(id) on delete cascade,
  student_link_id uuid not null references public.viva_pt_students(id) on delete cascade,
  description text check (description is null or char_length(description) <= 80),
  amount_cents integer not null check (amount_cents between 1 and 10000000),
  due_on date not null,
  paid_on date,
  created_at timestamptz not null default now()
);
create index if not exists viva_pt_payments_trainer on public.viva_pt_payments(trainer_id, due_on desc);
create index if not exists viva_pt_payments_link on public.viva_pt_payments(student_link_id, due_on desc);
alter table public.viva_pt_payments enable row level security;
drop policy if exists viva_pt_payments_trainer on public.viva_pt_payments;
create policy viva_pt_payments_trainer on public.viva_pt_payments for all to authenticated
  using ((select auth.uid()) = trainer_id)
  with check ((select auth.uid()) = trainer_id and public.viva_pt_owns_link(student_link_id));
revoke all on public.viva_pt_payments from anon, authenticated;
grant select, insert, update, delete on public.viva_pt_payments to authenticated;

-- 7) Convite: dados públicos do personal para a página do link (sem expor dados do aluno).
create or replace function public.viva_pt_invite_info(p_code text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v jsonb;
begin
  select jsonb_build_object('ok', true, 'trainer_name', p.display_name, 'photo_url', p.photo_url, 'cref', p.cref,
      'city', p.city, 'state', p.state, 'linked', s.student_id is not null, 'mine', s.student_id = auth.uid(), 'active', s.status = 'active')
    into v
    from public.viva_pt_students s join public.viva_partner_profiles p on p.user_id = s.trainer_id and p.status = 'approved'
    where s.invite_code = upper(btrim(coalesce(p_code, '')));
  return coalesce(v, jsonb_build_object('ok', false));
end $$;
revoke all on function public.viva_pt_invite_info(text) from public;
grant execute on function public.viva_pt_invite_info(text) to anon, authenticated;

create or replace function public.viva_pt_accept_invite(p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_link public.viva_pt_students%rowtype;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  select * into v_link from public.viva_pt_students where invite_code = upper(btrim(coalesce(p_code, ''))) for update;
  if not found or not exists (select 1 from public.viva_partner_profiles where user_id = v_link.trainer_id and status = 'approved') then
    raise exception 'invalid_invite' using errcode = 'P0001';
  end if;
  if v_link.trainer_id = v_uid then raise exception 'own_invite' using errcode = 'P0001'; end if;
  if v_link.student_id is not null and v_link.student_id <> v_uid then raise exception 'invite_used' using errcode = 'P0001'; end if;
  if v_link.student_id is null and exists (select 1 from public.viva_pt_students where trainer_id = v_link.trainer_id and student_id = v_uid) then
    raise exception 'already_linked' using errcode = 'P0001';
  end if;
  update public.viva_pt_students set student_id = v_uid, linked_at = coalesce(linked_at, now()), updated_at = now() where id = v_link.id;
  return jsonb_build_object('ok', true, 'link_id', v_link.id);
end $$;
revoke all on function public.viva_pt_accept_invite(text) from public, anon;
grant execute on function public.viva_pt_accept_invite(text) to authenticated;

-- 8) Aluno: seus personais (só dados públicos do personal).
create or replace function public.viva_pt_my_trainers()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('link_id', s.id, 'trainer_name', p.display_name, 'photo_url', p.photo_url,
      'cref', p.cref, 'whatsapp', p.whatsapp, 'instagram', p.instagram) order by s.linked_at), '[]'::jsonb)
    from public.viva_pt_students s join public.viva_partner_profiles p on p.user_id = s.trainer_id
    where s.student_id = auth.uid() and s.status = 'active';
$$;
revoke all on function public.viva_pt_my_trainers() from public, anon;
grant execute on function public.viva_pt_my_trainers() to authenticated;

-- 9) Aluno conclui um treino: conta na frequência (uma vez por treino por dia).
create or replace function public.viva_pt_checkin(p_workout uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_w record; v_today date := (now() at time zone 'America/Fortaleza')::date;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  select w.id, w.name, r.trainer_id, r.student_link_id into v_w
    from public.viva_pt_workouts w join public.viva_pt_routines r on r.id = w.routine_id
    join public.viva_pt_students s on s.id = r.student_link_id
    where w.id = p_workout and not r.archived and s.student_id = v_uid and s.status = 'active';
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  if exists (select 1 from public.viva_pt_checkins where student_link_id = v_w.student_link_id and workout_id = v_w.id and done_on = v_today) then
    return jsonb_build_object('ok', true, 'already', true);
  end if;
  insert into public.viva_pt_checkins(trainer_id, student_link_id, workout_id, workout_name, done_on, source)
  values (v_w.trainer_id, v_w.student_link_id, v_w.id, v_w.name, v_today, 'aluno');
  return jsonb_build_object('ok', true, 'already', false);
end $$;
revoke all on function public.viva_pt_checkin(uuid) from public, anon;
grant execute on function public.viva_pt_checkin(uuid) to authenticated;

-- 10) Aluno sai do acompanhamento (desfaz o vínculo; o personal continua com o histórico).
create or replace function public.viva_pt_leave(p_link uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  update public.viva_pt_students set student_id = null, status = 'inactive', updated_at = now()
    where id = p_link and student_id = auth.uid();
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.viva_pt_leave(uuid) from public, anon;
grant execute on function public.viva_pt_leave(uuid) to authenticated;
