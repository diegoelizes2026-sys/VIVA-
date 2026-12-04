-- Etapa 11 — Segurança e permissões.
-- Só aperta o que estava aberto demais. Nenhum dado muda e o que funciona continua igual.

-- 1) Funções de gatilho não precisam ser chamadas por ninguém de fora: o banco as roda sozinho.
do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname like 'viva\_pt\_%' and p.prorettype = 'trigger'::regtype
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
  end loop;
end $$;

-- 2) Funções da própria página do personal: só quem está logado.
revoke all on function public.viva_partner_my_page() from public, anon;
grant execute on function public.viva_partner_my_page() to authenticated;
revoke all on function public.viva_partner_set_slug(text) from public, anon;
grant execute on function public.viva_partner_set_slug(text) to authenticated;

-- 3) Consentimento de saúde: só o personal do aluno ou o próprio aluno podem consultar.
create or replace function public.viva_pt_has_consent(p_link uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.viva_pt_students s where s.id = p_link and s.health_consent_at is not null
    and (s.trainer_id = auth.uid() or (s.student_id = auth.uid() and s.status = 'active')));
$$;
revoke all on function public.viva_pt_has_consent(uuid) from public, anon;
grant execute on function public.viva_pt_has_consent(uuid) to authenticated;

-- 4) Plano e capacidade de outra pessoa não são consultáveis direto; seguem valendo dentro do banco.
revoke all on function public.viva_pt_has_plan(uuid) from public, anon, authenticated;
revoke all on function public.viva_pt_capacity(uuid) from public, anon, authenticated;

-- 5) Copiar uma ficha em rascunho gera outra em rascunho (antes a cópia ia direto para o aluno).
create or replace function public.viva_pt_copy_routine(p_routine uuid, p_target_link uuid, p_name text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); r public.viva_pt_routines%rowtype; v_new uuid; w record; v_w uuid; v_pos integer;
begin
  if v_uid is null or not public.viva_is_trainer() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into r from public.viva_pt_routines where id = p_routine and trainer_id = v_uid;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.viva_pt_students where id = p_target_link and trainer_id = v_uid) then raise exception 'not_found' using errcode = 'P0001'; end if;
  select coalesce(min(position), 0) - 1 into v_pos from public.viva_pt_routines where student_link_id = p_target_link;
  insert into public.viva_pt_routines(trainer_id, student_link_id, name, goal, level, archived, position, draft)
  values (v_uid, p_target_link, left(coalesce(nullif(btrim(p_name), ''), r.name), 80), r.goal, r.level, false, v_pos, coalesce(r.draft, false))
  returning id into v_new;
  for w in select * from public.viva_pt_workouts where routine_id = r.id order by position loop
    insert into public.viva_pt_workouts(trainer_id, routine_id, name, notes, position) values (v_uid, v_new, w.name, w.notes, w.position) returning id into v_w;
    insert into public.viva_pt_exercises(trainer_id, workout_id, name, muscle, sets_reps, load, rest_seconds, notes, position)
      select v_uid, v_w, name, muscle, sets_reps, case when p_target_link = r.student_link_id then load end, rest_seconds, notes, position from public.viva_pt_exercises where workout_id = w.id;
  end loop;
  return jsonb_build_object('ok', true, 'routine_id', v_new);
end $$;
