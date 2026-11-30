-- "Aluno de exemplo": com um toque o personal vê o painel funcionando (treinos, frequência, feedbacks,
-- avaliações, evolução de cargas e mensalidades). É um aluno fictício, sem conta, e pode ser excluído.
alter table public.viva_pt_students add column if not exists is_demo boolean not null default false;

create or replace function public.viva_pt_create_demo()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_link uuid; v_routine uuid; v_w uuid; v_today date := (now() at time zone 'America/Fortaleza')::date;
  d integer; v_ws uuid[] := '{}'; v_names text[] := array['Treino A - Peito e tríceps','Treino B - Pernas e glúteos','Treino C - Costas e bíceps'];
begin
  if v_uid is null or not public.viva_is_trainer() then raise exception 'forbidden' using errcode = '42501'; end if;
  select id into v_link from public.viva_pt_students where trainer_id = v_uid and is_demo;
  if v_link is not null then return jsonb_build_object('ok', true, 'student_id', v_link, 'existing', true); end if;

  insert into public.viva_pt_students(trainer_id, name, whatsapp, goal, level, monthly_fee_cents, due_day, status, is_demo, notes)
  values (v_uid, 'Maria (aluna de exemplo)', null, 'Hipertrofia', 'intermediario', 25000, 10, 'active', true,
    'Aluna de exemplo para você conhecer o painel. Pode excluir quando quiser (Opções > Excluir aluno). Joelho esquerdo sensível: evitar agachamento profundo.')
  returning id into v_link;

  insert into public.viva_pt_routines(trainer_id, student_link_id, name, goal, level, starts_on, ends_on)
  values (v_uid, v_link, 'Hipertrofia - fase 1', 'Hipertrofia', 'intermediario', v_today - 28, v_today + 30) returning id into v_routine;

  for d in 1..3 loop
    insert into public.viva_pt_workouts(trainer_id, routine_id, name, position) values (v_uid, v_routine, v_names[d], d - 1) returning id into v_w;
    v_ws := v_ws || v_w;
  end loop;
  insert into public.viva_pt_exercises(trainer_id, workout_id, name, muscle, sets_reps, load, rest_seconds, notes, position) values
    (v_uid, v_ws[1], 'Esteira caminhada', 'Cardio', '1x10 min', null, 0, 'Aquecimento leve', 0),
    (v_uid, v_ws[1], 'Supino reto com halteres', 'Peito', '4x10', '14kg cada lado', 90, 'Desça devagar, 2 segundos', 1),
    (v_uid, v_ws[1], 'Crucifixo máquina (peck deck)', 'Peito', '3x12', '25kg', 60, null, 2),
    (v_uid, v_ws[1], 'Tríceps na polia (corda)', 'Tríceps', '3x12', '20kg', 60, 'Cotovelos colados ao corpo', 3),
    (v_uid, v_ws[2], 'Leg press 45°', 'Quadríceps', '4x12', '100kg', 90, 'Até 90° por causa do joelho', 0),
    (v_uid, v_ws[2], 'Mesa flexora', 'Posterior', '3x12', '30kg', 60, null, 1),
    (v_uid, v_ws[2], 'Elevação pélvica com barra', 'Glúteos', '4x10', '40kg', 90, 'Segure 1 segundo no alto', 2),
    (v_uid, v_ws[2], 'Panturrilha em pé', 'Panturrilha', '4x15', '30kg', 45, null, 3),
    (v_uid, v_ws[3], 'Puxada frente na polia', 'Costas', '4x10', '35kg', 75, null, 0),
    (v_uid, v_ws[3], 'Remada baixa na polia', 'Costas', '3x12', '30kg', 60, null, 1),
    (v_uid, v_ws[3], 'Rosca alternada com halteres', 'Bíceps', '3x12', '8kg', 60, null, 2),
    (v_uid, v_ws[3], 'Prancha', 'Abdômen', '3x40s', null, 30, null, 3);

  -- 4 semanas de treinos (3 a 4 por semana), alternando A, B e C. Os feedbacks já entram prontos
  -- (sem disparar aviso no celular do personal): um respondido e um novo para ele responder.
  insert into public.viva_pt_checkins(trainer_id, student_link_id, workout_id, workout_name, done_on, source, feeling, pain, comment, feedback_at, reply, replied_at)
  select v_uid, v_link, x.id, x.name, v_today - dd.d, 'aluno',
    case dd.d when 6 then 'ideal' when 1 then 'dificil' end, dd.d = 1,
    case dd.d when 6 then 'Senti bem o peito hoje!' when 1 then 'O joelho incomodou um pouco no leg press.' end,
    case when dd.d in (6, 1) then now() - make_interval(days => dd.d) end,
    case dd.d when 6 then 'Boa, Maria! Semana que vem subimos 2kg no supino.' end,
    case dd.d when 6 then now() - interval '6 days' end
  from unnest(array[27,25,23,20,18,16,13,11,9,8,6,4,2,1]) as dd(d)
  join public.viva_pt_workouts x on x.id = v_ws[1 + (dd.d % 3)];

  -- Evolução de cargas (6 registros por exercício principal).
  insert into public.viva_pt_load_logs(trainer_id, student_link_id, exercise_key, exercise_name, load_kg, reps, done_on, source)
  select v_uid, v_link, lower(n), n, l, r, v_today - dd, 'aluno' from (values
    ('Supino reto com halteres', 10.0, 10, 27), ('Supino reto com halteres', 10.0, 10, 20), ('Supino reto com halteres', 12.0, 10, 13), ('Supino reto com halteres', 12.0, 10, 9), ('Supino reto com halteres', 14.0, 8, 6), ('Supino reto com halteres', 14.0, 10, 2),
    ('Leg press 45°', 80.0, 12, 25), ('Leg press 45°', 85.0, 12, 18), ('Leg press 45°', 90.0, 12, 11), ('Leg press 45°', 95.0, 12, 8), ('Leg press 45°', 100.0, 12, 4), ('Leg press 45°', 100.0, 12, 1),
    ('Puxada frente na polia', 25.0, 10, 23), ('Puxada frente na polia', 27.5, 10, 16), ('Puxada frente na polia', 30.0, 10, 9), ('Puxada frente na polia', 32.5, 10, 6), ('Puxada frente na polia', 35.0, 10, 2)
  ) t(n, l, r, dd) on conflict do nothing;

  -- Duas avaliações físicas (início e agora).
  insert into public.viva_pt_assessments(trainer_id, student_link_id, assessed_on, weight_kg, height_cm, body_fat_pct, muscle_kg, waist_cm, hip_cm, arm_cm, thigh_cm, notes) values
    (v_uid, v_link, v_today - 28, 68.4, 165, 29.5, 24.1, 79, 101, 28.5, 57, 'Avaliação inicial. Meta: ganhar massa e reduzir gordura.'),
    (v_uid, v_link, v_today - 1, 67.2, 165, 27.1, 25.0, 76, 100, 29.5, 58, 'Ótima evolução: -2,4% de gordura e +0,9 kg de massa muscular.');

  -- Mensalidades: mês passado paga, este mês em aberto.
  insert into public.viva_pt_payments(trainer_id, student_link_id, description, amount_cents, due_on, paid_on) values
    (v_uid, v_link, 'Mensalidade', 25000, v_today - 30, v_today - 29),
    (v_uid, v_link, 'Mensalidade', 25000, v_today + 5, null);

  return jsonb_build_object('ok', true, 'student_id', v_link, 'existing', false);
end $$;
revoke all on function public.viva_pt_create_demo() from public, anon;
grant execute on function public.viva_pt_create_demo() to authenticated;
