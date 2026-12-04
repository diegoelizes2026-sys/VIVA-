-- Copiar rotina (com treinos e exercícios) para outro aluno, ou para o mesmo aluno (nova fase).
-- Serve de "modelo": o personal monta uma vez e reaproveita em quantos alunos quiser.
create or replace function public.viva_pt_copy_routine(p_routine uuid, p_target_link uuid, p_name text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); r public.viva_pt_routines%rowtype; v_new uuid; w record; v_w uuid; v_pos integer;
begin
  if v_uid is null or not public.viva_is_trainer() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into r from public.viva_pt_routines where id = p_routine and trainer_id = v_uid;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.viva_pt_students where id = p_target_link and trainer_id = v_uid) then raise exception 'not_found' using errcode = 'P0001'; end if;
  select coalesce(min(position), 0) - 1 into v_pos from public.viva_pt_routines where student_link_id = p_target_link;
  insert into public.viva_pt_routines(trainer_id, student_link_id, name, goal, level, archived, position)
  values (v_uid, p_target_link, left(coalesce(nullif(btrim(p_name), ''), r.name), 80), r.goal, r.level, false, v_pos)
  returning id into v_new;
  for w in select * from public.viva_pt_workouts where routine_id = r.id order by position loop
    insert into public.viva_pt_workouts(trainer_id, routine_id, name, notes, position) values (v_uid, v_new, w.name, w.notes, w.position) returning id into v_w;
    insert into public.viva_pt_exercises(trainer_id, workout_id, name, muscle, sets_reps, load, rest_seconds, notes, position)
      select v_uid, v_w, name, muscle, sets_reps, case when p_target_link = r.student_link_id then load end, rest_seconds, notes, position from public.viva_pt_exercises where workout_id = w.id; -- carga é de cada aluno: só copia na mesma ficha
  end loop;
  return jsonb_build_object('ok', true, 'routine_id', v_new);
end $$;
revoke all on function public.viva_pt_copy_routine(uuid, uuid, text) from public, anon;
grant execute on function public.viva_pt_copy_routine(uuid, uuid, text) to authenticated;
