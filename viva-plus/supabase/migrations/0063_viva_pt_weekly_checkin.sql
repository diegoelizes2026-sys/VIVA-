-- Etapa 6 — Feedback e acompanhamento: check-in semanal do aluno (satisfação, disposição, dificuldade
-- e dificuldades da semana), resposta do personal, lembrete automático e avisos no celular.
-- O feedback depois de cada treino (viva_pt_checkins) continua igual.

-- 1) O personal pode desligar o check-in semanal de um aluno (padrão: ligado).
alter table public.viva_pt_students add column if not exists weekly_checkin boolean not null default true;
grant insert (weekly_checkin), update (weekly_checkin) on public.viva_pt_students to authenticated;

-- 2) Respostas da semana (uma por aluno por semana; a semana começa na segunda).
create table if not exists public.viva_pt_weekly_checkins (
  id uuid primary key default gen_random_uuid(),
  student_link_id uuid not null references public.viva_pt_students(id) on delete cascade,
  trainer_id uuid not null references auth.users(id) on delete cascade,
  week_start date not null,
  satisfaction smallint not null check (satisfaction between 1 and 5),
  energy smallint not null check (energy between 1 and 5),
  difficulty smallint not null check (difficulty between 1 and 5),
  struggles text[] not null default '{}' check (struggles <@ array['tempo','motivacao','dor','cansaco','alimentacao','sono','tecnica','rotina']::text[]),
  comment text check (comment is null or char_length(comment) <= 600),
  reply text check (reply is null or char_length(reply) <= 600),
  replied_at timestamptz,
  created_at timestamptz not null default now(),
  unique (student_link_id, week_start)
);
create index if not exists viva_pt_weekly_checkins_trainer on public.viva_pt_weekly_checkins(trainer_id, week_start desc);
alter table public.viva_pt_weekly_checkins enable row level security;
drop policy if exists viva_pt_weekly_trainer on public.viva_pt_weekly_checkins;
create policy viva_pt_weekly_trainer on public.viva_pt_weekly_checkins for select to authenticated using (public.viva_pt_owns_link(student_link_id));
drop policy if exists viva_pt_weekly_student on public.viva_pt_weekly_checkins;
create policy viva_pt_weekly_student on public.viva_pt_weekly_checkins for select to authenticated using (public.viva_pt_is_my_link(student_link_id));
revoke all on public.viva_pt_weekly_checkins from anon, authenticated;
grant select on public.viva_pt_weekly_checkins to authenticated;

create or replace function public.viva_pt_week_start(p_day date default null)
returns date language sql stable set search_path = '' as $$
  select (coalesce(p_day, (now() at time zone 'America/Fortaleza')::date) - (extract(isodow from coalesce(p_day, (now() at time zone 'America/Fortaleza')::date))::int - 1));
$$;

-- O aluno responde (ou corrige) o check-in da semana atual.
create or replace function public.viva_pt_weekly_submit(p_link uuid, p_satisfaction int, p_energy int, p_difficulty int, p_struggles text[], p_comment text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare s public.viva_pt_students%rowtype; v_id uuid; v_week date := public.viva_pt_week_start();
begin
  if not public.viva_pt_is_my_link(p_link) then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into s from public.viva_pt_students where id = p_link;
  insert into public.viva_pt_weekly_checkins(student_link_id, trainer_id, week_start, satisfaction, energy, difficulty, struggles, comment)
  values (p_link, s.trainer_id, v_week, p_satisfaction, p_energy, p_difficulty, coalesce(p_struggles, '{}'), nullif(left(btrim(coalesce(p_comment, '')), 600), ''))
  on conflict (student_link_id, week_start) do update set satisfaction = excluded.satisfaction, energy = excluded.energy, difficulty = excluded.difficulty,
    struggles = excluded.struggles, comment = excluded.comment, created_at = now()
  returning id into v_id;
  perform public.viva_pt_push(s.trainer_id, 'pt:wk:in:' || v_id || ':' || extract(epoch from now())::bigint, 'Check-in semanal de ' || split_part(s.name, ' ', 1),
    'Satisfação ' || p_satisfaction || '/5 · disposição ' || p_energy || '/5 · dificuldade ' || p_difficulty || '/5', '/personal/aluno/' || s.id);
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;
revoke all on function public.viva_pt_weekly_submit(uuid, int, int, int, text[], text) from public, anon;
grant execute on function public.viva_pt_weekly_submit(uuid, int, int, int, text[], text) to authenticated;

-- O personal responde o check-in (o aluno recebe aviso).
create or replace function public.viva_pt_weekly_reply(p_id uuid, p_reply text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.viva_pt_weekly_checkins%rowtype; v_text text := nullif(left(btrim(coalesce(p_reply, '')), 600), ''); v_student uuid; v_trainer text;
begin
  select * into r from public.viva_pt_weekly_checkins where id = p_id;
  if not found or not public.viva_pt_owns_link(r.student_link_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.viva_pt_weekly_checkins set reply = v_text, replied_at = case when v_text is null then null else now() end where id = p_id;
  if v_text is not null then
    select student_id into v_student from public.viva_pt_students where id = r.student_link_id;
    select display_name into v_trainer from public.viva_partner_profiles where user_id = r.trainer_id;
    if v_student is not null then perform public.viva_pt_push(v_student, 'pt:wk:re:' || p_id || ':' || extract(epoch from now())::bigint,
      coalesce(split_part(v_trainer, ' ', 1), 'Seu personal') || ' respondeu seu check-in', left(v_text, 140), '/meu-personal?aba=feedbacks'); end if;
  end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.viva_pt_weekly_reply(uuid, text) from public, anon;
grant execute on function public.viva_pt_weekly_reply(uuid, text) to authenticated;

-- 3) Lembrete: sexta a partir das 18h (Fortaleza) e no fim de semana, uma vez por semana, para quem ainda não respondeu.
create or replace function public.viva_pt_enqueue_weekly_checkin()
returns void language plpgsql security definer set search_path = '' as $$
declare v_now timestamp := now() at time zone 'America/Fortaleza'; v_week date := public.viva_pt_week_start(); r record;
begin
  if not ((extract(isodow from v_now) = 5 and extract(hour from v_now) >= 18) or extract(isodow from v_now) in (6, 7)) then return; end if;
  if extract(hour from v_now) < 9 or extract(hour from v_now) >= 21 then return; end if;
  for r in
    select s.id, s.student_id, p.display_name from public.viva_pt_students s join public.viva_partner_profiles p on p.user_id = s.trainer_id
    where s.status = 'active' and s.weekly_checkin and s.student_id is not null and not coalesce(s.is_demo, false)
      and not exists (select 1 from public.viva_pt_weekly_checkins w where w.student_link_id = s.id and w.week_start = v_week)
  loop
    perform public.viva_pt_push(r.student_id, 'pt:wk:rem:' || r.id || ':' || v_week, 'Como foi sua semana de treino?',
      'Responda o check-in rápido para ' || coalesce(split_part(r.display_name, ' ', 1), 'seu personal') || ' (1 minuto).', '/meu-personal?aba=feedbacks');
  end loop;
end $$;
revoke all on function public.viva_pt_enqueue_weekly_checkin() from public, anon, authenticated;
