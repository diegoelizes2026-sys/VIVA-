-- Evolução de cargas: o aluno anota a carga usada em cada exercício durante o treino (uma por exercício por dia);
-- o personal vê o gráfico da evolução. O personal também pode anotar (treino presencial).

create table if not exists public.viva_pt_load_logs (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references auth.users(id) on delete cascade,
  student_link_id uuid not null references public.viva_pt_students(id) on delete cascade,
  exercise_id uuid references public.viva_pt_exercises(id) on delete set null,
  exercise_key text not null check (char_length(exercise_key) between 1 and 80),
  exercise_name text not null check (char_length(exercise_name) between 1 and 80),
  load_kg numeric(6,1) not null check (load_kg between 0 and 1000),
  reps smallint check (reps is null or reps between 1 and 200),
  done_on date not null default ((now() at time zone 'America/Fortaleza')::date),
  source text not null default 'aluno' check (source in ('aluno','personal')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (student_link_id, exercise_key, done_on)
);
create index if not exists viva_pt_load_logs_link on public.viva_pt_load_logs(student_link_id, exercise_key, done_on);
alter table public.viva_pt_load_logs enable row level security;
drop policy if exists viva_pt_load_logs_trainer on public.viva_pt_load_logs;
create policy viva_pt_load_logs_trainer on public.viva_pt_load_logs for select to authenticated using ((select auth.uid()) = trainer_id);
drop policy if exists viva_pt_load_logs_student on public.viva_pt_load_logs;
create policy viva_pt_load_logs_student on public.viva_pt_load_logs for select to authenticated using (public.viva_pt_is_my_link(student_link_id));
revoke all on public.viva_pt_load_logs from anon, authenticated;
grant select on public.viva_pt_load_logs to authenticated;

-- Anotar (ou apagar, com carga vazia) a carga de um exercício. Aluno: só hoje. Personal: qualquer dia até hoje.
create or replace function public.viva_pt_log_load(p_exercise uuid, p_load numeric, p_reps integer default null, p_date date default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_today date := (now() at time zone 'America/Fortaleza')::date; e record; v_src text; v_day date; v_key text;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  select x.id, x.name, s.id as link_id, s.trainer_id, s.student_id, s.status into e
    from public.viva_pt_exercises x join public.viva_pt_workouts w on w.id = x.workout_id
    join public.viva_pt_routines r on r.id = w.routine_id join public.viva_pt_students s on s.id = r.student_link_id
    where x.id = p_exercise;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  if e.student_id = v_uid and e.status = 'active' then v_src := 'aluno'; v_day := v_today;
  elsif e.trainer_id = v_uid and public.viva_is_trainer() then v_src := 'personal'; v_day := least(coalesce(p_date, v_today), v_today);
  else raise exception 'not_found' using errcode = 'P0001'; end if;
  v_key := left(regexp_replace(lower(btrim(e.name)), '\s+', ' ', 'g'), 80);
  if p_load is null then
    delete from public.viva_pt_load_logs where student_link_id = e.link_id and exercise_key = v_key and done_on = v_day;
    return jsonb_build_object('ok', true, 'deleted', true);
  end if;
  if p_load < 0 or p_load > 1000 then raise exception 'invalid_load' using errcode = 'P0001'; end if;
  insert into public.viva_pt_load_logs(trainer_id, student_link_id, exercise_id, exercise_key, exercise_name, load_kg, reps, done_on, source)
  values (e.trainer_id, e.link_id, e.id, v_key, left(e.name, 80), round(p_load, 1), case when p_reps between 1 and 200 then p_reps end, v_day, v_src)
  on conflict (student_link_id, exercise_key, done_on) do update set load_kg = excluded.load_kg, reps = excluded.reps, exercise_id = excluded.exercise_id,
    exercise_name = excluded.exercise_name, source = excluded.source, updated_at = now();
  return jsonb_build_object('ok', true, 'done_on', v_day);
end $$;
revoke all on function public.viva_pt_log_load(uuid, numeric, integer, date) from public, anon;
grant execute on function public.viva_pt_log_load(uuid, numeric, integer, date) to authenticated;
