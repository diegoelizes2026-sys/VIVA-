-- Etapa 3 — Montagem de treinos: dias da semana por treino, histórico de alterações da ficha
-- e fotos/GIFs dos exercícios (no mesmo lugar dos vídeos, que o aluno já vê).

-- 1) Dias da semana de cada treino (1 = segunda ... 7 = domingo). Vazio = qualquer dia.
alter table public.viva_pt_workouts add column if not exists weekdays smallint[] not null default '{}';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'viva_pt_workouts_weekdays_check') then
    alter table public.viva_pt_workouts add constraint viva_pt_workouts_weekdays_check check (weekdays <@ array[1,2,3,4,5,6,7]::smallint[]);
  end if;
end $$;

-- 2) Histórico de alterações da ficha (escrito só pelo banco, nos gatilhos abaixo; só o personal dono lê).
create table if not exists public.viva_pt_routine_history (
  id bigint generated always as identity primary key,
  trainer_id uuid not null,
  routine_id uuid not null,
  happened_at timestamptz not null default now(),
  action text not null check (char_length(action) <= 40),
  detail text check (detail is null or char_length(detail) <= 300)
);
create index if not exists viva_pt_routine_history_routine on public.viva_pt_routine_history(routine_id, happened_at desc);
alter table public.viva_pt_routine_history enable row level security;
drop policy if exists viva_pt_routine_history_trainer on public.viva_pt_routine_history;
create policy viva_pt_routine_history_trainer on public.viva_pt_routine_history for select to authenticated
  using ((select auth.uid()) = trainer_id);
revoke all on public.viva_pt_routine_history from anon, authenticated;
grant select on public.viva_pt_routine_history to authenticated;

create or replace function public.viva_pt_log(p_trainer uuid, p_routine uuid, p_action text, p_detail text)
returns void language sql security definer set search_path = '' as $$
  insert into public.viva_pt_routine_history(trainer_id, routine_id, action, detail) values (p_trainer, p_routine, left(p_action, 40), left(p_detail, 300));
$$;
revoke all on function public.viva_pt_log(uuid, uuid, text, text) from public, anon, authenticated;

-- Ficha recém-criada (ou copiada) não enche o histórico com cada exercício: só registra "Ficha criada".
create or replace function public.viva_pt_routine_is_new(p_routine uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.viva_pt_routines where id = p_routine and created_at > now() - interval '10 seconds');
$$;
revoke all on function public.viva_pt_routine_is_new(uuid) from public, anon, authenticated;

create or replace function public.viva_pt_routines_history()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then perform public.viva_pt_log(new.trainer_id, new.id, 'Ficha criada', new.name); return new; end if;
  if new.name is distinct from old.name then perform public.viva_pt_log(new.trainer_id, new.id, 'Ficha renomeada', old.name || ' → ' || new.name); end if;
  if new.starts_on is distinct from old.starts_on or new.ends_on is distinct from old.ends_on then
    perform public.viva_pt_log(new.trainer_id, new.id, 'Datas alteradas', coalesce(to_char(new.starts_on, 'DD/MM/YYYY'), 'sem início') || ' até ' || coalesce(to_char(new.ends_on, 'DD/MM/YYYY'), 'sem fim'));
  end if;
  if new.archived is distinct from old.archived then perform public.viva_pt_log(new.trainer_id, new.id, case when new.archived then 'Ficha arquivada' else 'Ficha reativada' end, null); end if;
  if new.goal is distinct from old.goal or new.level is distinct from old.level then perform public.viva_pt_log(new.trainer_id, new.id, 'Objetivo ou nível alterado', concat_ws(' · ', new.goal, new.level)); end if;
  return new;
end $$;
drop trigger if exists viva_pt_routines_history on public.viva_pt_routines;
create trigger viva_pt_routines_history after insert or update on public.viva_pt_routines for each row execute function public.viva_pt_routines_history();

create or replace function public.viva_pt_workouts_history()
returns trigger language plpgsql security definer set search_path = '' as $$
declare dn text[] := array['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'];
  fmt_days text;
begin
  if tg_op = 'DELETE' then
    if exists (select 1 from public.viva_pt_routines where id = old.routine_id) then perform public.viva_pt_log(old.trainer_id, old.routine_id, 'Treino excluído', old.name); end if;
    return old;
  end if;
  if public.viva_pt_routine_is_new(new.routine_id) then return new; end if;
  if tg_op = 'INSERT' then perform public.viva_pt_log(new.trainer_id, new.routine_id, 'Treino incluído', new.name); return new; end if;
  if new.name is distinct from old.name then perform public.viva_pt_log(new.trainer_id, new.routine_id, 'Treino renomeado', old.name || ' → ' || new.name); end if;
  if new.weekdays is distinct from old.weekdays then
    select coalesce(string_agg(dn[d], ', ' order by d), 'qualquer dia') into fmt_days from unnest(new.weekdays) d;
    perform public.viva_pt_log(new.trainer_id, new.routine_id, 'Dias do treino', new.name || ': ' || fmt_days);
  end if;
  return new;
end $$;
drop trigger if exists viva_pt_workouts_history on public.viva_pt_workouts;
create trigger viva_pt_workouts_history after insert or update or delete on public.viva_pt_workouts for each row execute function public.viva_pt_workouts_history();

create or replace function public.viva_pt_exercises_history()
returns trigger language plpgsql security definer set search_path = '' as $$
declare w public.viva_pt_workouts%rowtype; v_changes text;
begin
  select * into w from public.viva_pt_workouts where id = coalesce(new.workout_id, old.workout_id);
  if not found then return coalesce(new, old); end if;
  if tg_op = 'DELETE' then perform public.viva_pt_log(w.trainer_id, w.routine_id, 'Exercício removido', w.name || ': ' || old.name); return old; end if;
  if public.viva_pt_routine_is_new(w.routine_id) then return new; end if;
  if tg_op = 'INSERT' then perform public.viva_pt_log(w.trainer_id, w.routine_id, 'Exercício incluído', w.name || ': ' || new.name); return new; end if;
  v_changes := concat_ws(', ',
    case when new.sets_reps is distinct from old.sets_reps then 'séries ' || coalesce(old.sets_reps, '—') || ' → ' || coalesce(new.sets_reps, '—') end,
    case when new.load is distinct from old.load then 'carga ' || coalesce(old.load, '—') || ' → ' || coalesce(new.load, '—') end,
    case when new.rest_seconds is distinct from old.rest_seconds then 'descanso ' || coalesce(old.rest_seconds::text || 's', '—') || ' → ' || coalesce(new.rest_seconds::text || 's', '—') end,
    case when new.notes is distinct from old.notes then 'observação' end,
    case when new.name is distinct from old.name then 'nome ' || old.name || ' → ' || new.name end);
  if v_changes <> '' then perform public.viva_pt_log(w.trainer_id, w.routine_id, 'Exercício alterado', w.name || ' · ' || new.name || ': ' || v_changes); end if;
  return new;
end $$;
drop trigger if exists viva_pt_exercises_history on public.viva_pt_exercises;
create trigger viva_pt_exercises_history after insert or update or delete on public.viva_pt_exercises for each row execute function public.viva_pt_exercises_history();

-- 3) Fotos e GIFs dos exercícios no mesmo armazenamento dos vídeos (o aluno do personal já vê).
update storage.buckets set allowed_mime_types = array['video/mp4','video/quicktime','video/webm','video/3gpp','image/jpeg','image/png','image/webp','image/gif']
where id = 'viva-pt-videos';
