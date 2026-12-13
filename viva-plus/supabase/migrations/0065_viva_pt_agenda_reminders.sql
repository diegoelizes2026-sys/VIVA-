-- Etapa 8 — Agenda e notificações: horários marcados com o aluno (com repetição semanal), lembretes automáticos
-- (horário marcado, dia de treino, mensalidade, alunos sem treinar) e preferências de aviso de cada pessoa.
-- Nada existente é removido; os avisos de hoje continuam iguais.

-- 1) Agenda de atendimentos.
create table if not exists public.viva_pt_sessions (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  student_link_id uuid not null references public.viva_pt_students(id) on delete cascade,
  starts_at timestamptz not null,
  duration_min smallint not null default 60 check (duration_min between 15 and 240),
  kind text not null default 'presencial' check (kind in ('presencial','online')),
  place text check (place is null or char_length(place) <= 120),
  notes text check (notes is null or char_length(notes) <= 300),
  status text not null default 'scheduled' check (status in ('scheduled','done','missed','cancelled')),
  cancelled_by text check (cancelled_by is null or cancelled_by in ('personal','aluno')),
  cancel_reason text check (cancel_reason is null or char_length(cancel_reason) <= 200),
  student_confirmed_at timestamptz,
  series_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists viva_pt_sessions_trainer on public.viva_pt_sessions(trainer_id, starts_at);
create index if not exists viva_pt_sessions_link on public.viva_pt_sessions(student_link_id, starts_at);
alter table public.viva_pt_sessions enable row level security;
drop policy if exists viva_pt_sessions_trainer on public.viva_pt_sessions;
create policy viva_pt_sessions_trainer on public.viva_pt_sessions for all to authenticated
  using ((select auth.uid()) = trainer_id and public.viva_pt_owns_link(student_link_id))
  with check ((select auth.uid()) = trainer_id and public.viva_pt_owns_link(student_link_id));
drop policy if exists viva_pt_sessions_student on public.viva_pt_sessions;
create policy viva_pt_sessions_student on public.viva_pt_sessions for select to authenticated using (public.viva_pt_is_my_link(student_link_id));
revoke all on public.viva_pt_sessions from anon, authenticated;
grant select, delete on public.viva_pt_sessions to authenticated;
grant insert (student_link_id, starts_at, duration_min, kind, place, notes, series_id) on public.viva_pt_sessions to authenticated;
grant update (starts_at, duration_min, kind, place, notes, status, cancel_reason, updated_at) on public.viva_pt_sessions to authenticated;

-- Texto curto do horário (ex.: "qui 05/12 às 18:00"), no fuso de Fortaleza.
create or replace function public.viva_pt_when(p timestamptz)
returns text language sql immutable set search_path = '' as $$
  select (array['seg','ter','qua','qui','sex','sáb','dom'])[extract(isodow from p at time zone 'America/Fortaleza')::int]
    || ' ' || to_char(p at time zone 'America/Fortaleza', 'DD/MM') || ' às ' || to_char(p at time zone 'America/Fortaleza', 'HH24:MI');
$$;

create or replace function public.viva_pt_cap(p text)
returns text language sql immutable set search_path = '' as $$ select upper(left(p, 1)) || substr(p, 2) $$;

-- Sem horários sobrepostos para o mesmo personal; personal cancelando registra quem cancelou.
create or replace function public.viva_pt_sessions_before()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'cancelled' and (tg_op = 'INSERT' or old.status <> 'cancelled') and new.cancelled_by is null then new.cancelled_by := 'personal'; end if;
  if new.status = 'scheduled' and exists (
    select 1 from public.viva_pt_sessions o where o.trainer_id = new.trainer_id and o.id <> new.id and o.status = 'scheduled'
      and tstzrange(o.starts_at, o.starts_at + make_interval(mins => o.duration_min)) && tstzrange(new.starts_at, new.starts_at + make_interval(mins => new.duration_min))) then
    raise exception 'session_conflict' using errcode = '23P01', hint = 'Já existe um horário marcado nesse período.';
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists viva_pt_sessions_before on public.viva_pt_sessions;
create trigger viva_pt_sessions_before before insert or update on public.viva_pt_sessions for each row execute function public.viva_pt_sessions_before();

-- Avisos para o aluno: horário novo (uma vez por série), remarcado e cancelado pelo personal.
create or replace function public.viva_pt_sessions_notify()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_student uuid; v_trainer text;
begin
  select s.student_id into v_student from public.viva_pt_students s where s.id = new.student_link_id;
  if v_student is null then return new; end if;
  select split_part(display_name, ' ', 1) into v_trainer from public.viva_partner_profiles where user_id = new.trainer_id;
  v_trainer := coalesce(v_trainer, 'Seu personal');
  if tg_op = 'INSERT' and new.status = 'scheduled' and new.starts_at > now() then
    perform public.viva_pt_push(v_student, 'pt:ses:new:' || coalesce(new.series_id, new.id), 'Horário marcado com ' || v_trainer,
      public.viva_pt_cap(public.viva_pt_when(new.starts_at)) || case when new.series_id is not null then ' (toda semana)' else '' end || coalesce(' · ' || new.place, '') || '.', '/meu-personal?aba=personal');
  elsif tg_op = 'UPDATE' and new.status = 'scheduled' and old.status = 'scheduled' and new.starts_at <> old.starts_at and new.starts_at > now() then
    perform public.viva_pt_push(v_student, 'pt:ses:mov:' || new.id || ':' || extract(epoch from new.starts_at)::bigint, 'Horário remarcado',
      v_trainer || ' mudou seu horário para ' || public.viva_pt_when(new.starts_at) || '.', '/meu-personal?aba=personal');
  elsif tg_op = 'UPDATE' and new.status = 'cancelled' and old.status = 'scheduled' and new.cancelled_by = 'personal' and new.starts_at > now() then
    perform public.viva_pt_push(v_student, 'pt:ses:cx:' || new.id, 'Horário cancelado',
      v_trainer || ' cancelou o horário de ' || public.viva_pt_when(new.starts_at) || coalesce(': ' || new.cancel_reason, '') || '.', '/meu-personal?aba=personal');
  end if;
  return new;
end $$;
drop trigger if exists viva_pt_sessions_notify on public.viva_pt_sessions;
create trigger viva_pt_sessions_notify after insert or update on public.viva_pt_sessions for each row execute function public.viva_pt_sessions_notify();

-- O aluno confirma presença ou cancela (com motivo). O personal é avisado.
create or replace function public.viva_pt_session_respond(p_id uuid, p_action text, p_reason text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.viva_pt_sessions%rowtype; v_name text;
begin
  select * into r from public.viva_pt_sessions where id = p_id for update;
  if not found or not public.viva_pt_is_my_link(r.student_link_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  if r.status <> 'scheduled' or r.starts_at < now() then raise exception 'not_open' using errcode = '22023'; end if;
  select split_part(name, ' ', 1) into v_name from public.viva_pt_students where id = r.student_link_id;
  if p_action = 'confirm' then
    update public.viva_pt_sessions set student_confirmed_at = now() where id = p_id;
    perform public.viva_pt_push(r.trainer_id, 'pt:ses:ok:' || p_id, v_name || ' confirmou presença', public.viva_pt_cap(public.viva_pt_when(r.starts_at)) || '.', '/personal/agenda');
  elsif p_action = 'cancel' then
    update public.viva_pt_sessions set status = 'cancelled', cancelled_by = 'aluno', cancel_reason = nullif(left(btrim(coalesce(p_reason, '')), 200), '') where id = p_id;
    perform public.viva_pt_push(r.trainer_id, 'pt:ses:cxa:' || p_id, v_name || ' cancelou o horário',
      public.viva_pt_cap(public.viva_pt_when(r.starts_at)) || coalesce(': ' || nullif(left(btrim(coalesce(p_reason, '')), 120), ''), '') || '.', '/personal/agenda');
  else raise exception 'bad action' using errcode = '22023';
  end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.viva_pt_session_respond(uuid, text, text) from public, anon;
grant execute on function public.viva_pt_session_respond(uuid, text, text) to authenticated;

-- 2) Preferências de aviso (cada um liga ou desliga os próprios lembretes; sem linha = tudo ligado).
create table if not exists public.viva_pt_notify_prefs (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  workout_reminder boolean not null default true,
  workout_time time not null default '07:00',
  payment_reminder boolean not null default true,
  session_reminder boolean not null default true,
  weekly_checkin boolean not null default true,
  inactivity_alert boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.viva_pt_notify_prefs enable row level security;
drop policy if exists viva_pt_notify_prefs_own on public.viva_pt_notify_prefs;
create policy viva_pt_notify_prefs_own on public.viva_pt_notify_prefs for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.viva_pt_notify_prefs from anon, authenticated;
grant select, insert, update on public.viva_pt_notify_prefs to authenticated;

create or replace function public.viva_pt_pref(p_user uuid, p_kind text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select case p_kind when 'workout' then workout_reminder when 'payment' then payment_reminder when 'session' then session_reminder
    when 'weekly' then weekly_checkin when 'inactivity' then inactivity_alert end from public.viva_pt_notify_prefs where user_id = p_user), true);
$$;
revoke all on function public.viva_pt_pref(uuid, text) from public, anon, authenticated;

-- 3) Lembretes automáticos (o agendador chama a cada minuto; cada aviso sai uma vez só pela chave).
create or replace function public.viva_pt_enqueue_reminders()
returns integer language plpgsql security definer set search_path = '' as $$
declare v_now timestamp := now() at time zone 'America/Fortaleza'; v_today date := (now() at time zone 'America/Fortaleza')::date;
  v_dow int := extract(isodow from now() at time zone 'America/Fortaleza')::int; v_hour int := extract(hour from now() at time zone 'America/Fortaleza')::int;
  r record; n int := 0;
begin
  -- a) Horário marcado: 2 h antes (a partir das 6 h), para o aluno e para o personal.
  if v_hour >= 6 then
    for r in
      select x.id, x.starts_at, x.trainer_id, x.place, s.student_id, s.name, split_part(p.display_name, ' ', 1) as trainer
      from public.viva_pt_sessions x join public.viva_pt_students s on s.id = x.student_link_id
      left join public.viva_partner_profiles p on p.user_id = x.trainer_id
      where x.status = 'scheduled' and x.starts_at > now() and x.starts_at <= now() + interval '2 hours' and s.status = 'active'
    loop
      if r.student_id is not null and public.viva_pt_pref(r.student_id, 'session') then
        perform public.viva_pt_push(r.student_id, 'pt:ses:rem:' || r.id, 'Seu horário com ' || coalesce(r.trainer, 'seu personal') || ' é às ' || to_char(r.starts_at at time zone 'America/Fortaleza', 'HH24:MI'),
          coalesce(r.place || '. ', '') || 'Se não puder ir, avise pelo app.', '/meu-personal?aba=personal'); n := n + 1;
      end if;
      if public.viva_pt_pref(r.trainer_id, 'session') then
        perform public.viva_pt_push(r.trainer_id, 'pt:ses:remt:' || r.id, 'Às ' || to_char(r.starts_at at time zone 'America/Fortaleza', 'HH24:MI') || ': ' || split_part(r.name, ' ', 1),
          coalesce(r.place, 'Horário marcado') || '.', '/personal/agenda'); n := n + 1;
      end if;
    end loop;
  end if;

  -- b) Dia de treino: no horário escolhido pelo aluno (padrão 7 h, janela de 1 h), se ainda não treinou hoje.
  for r in
    select distinct on (s.id) s.id, s.student_id, w.name, coalesce(np.workout_time, '07:00'::time) as at
    from public.viva_pt_students s
    join public.viva_pt_routines rt on rt.student_link_id = s.id and not rt.archived
      and (rt.starts_on is null or rt.starts_on <= v_today) and (rt.ends_on is null or rt.ends_on >= v_today)
    join public.viva_pt_workouts w on w.routine_id = rt.id and v_dow = any (w.weekdays)
    left join public.viva_pt_notify_prefs np on np.user_id = s.student_id
    where s.status = 'active' and s.student_id is not null and not coalesce(s.is_demo, false) and coalesce(np.workout_reminder, true)
      and not exists (select 1 from public.viva_pt_checkins c where c.student_link_id = s.id and c.done_on = v_today)
    order by s.id, w.position
  loop
    if v_now::time >= r.at and v_now::time < r.at + interval '1 hour' then
      perform public.viva_pt_push(r.student_id, 'pt:tr:' || r.id || ':' || v_today, 'Hoje é dia de ' || r.name || ' 💪', 'Seu treino já está no app. Bora?', '/meu-personal'); n := n + 1;
    end if;
  end loop;

  -- c) Mensalidade: 2 dias antes e no dia do vencimento, entre 9 h e 21 h, se ainda não foi paga.
  if v_hour between 9 and 20 then
    for r in
      select pm.id, pm.due_on, pm.amount_cents, s.student_id, split_part(p.display_name, ' ', 1) as trainer,
        exists (select 1 from public.viva_pt_mp_accounts a where a.trainer_id = pm.trainer_id and a.status = 'active') as online
      from public.viva_pt_payments pm join public.viva_pt_students s on s.id = pm.student_link_id
      left join public.viva_partner_profiles p on p.user_id = pm.trainer_id
      where pm.paid_on is null and pm.due_on in (v_today, v_today + 2) and s.status = 'active' and s.student_id is not null and not coalesce(s.is_demo, false)
    loop
      if public.viva_pt_pref(r.student_id, 'payment') then
        perform public.viva_pt_push(r.student_id, 'pt:due:' || r.id || ':' || v_today,
          case when r.due_on = v_today then 'Sua mensalidade vence hoje' else 'Sua mensalidade vence em 2 dias' end,
          'R$ ' || translate(to_char(r.amount_cents / 100.0, 'FM999G999G990D00'), ',.', '.,') || ' para ' || coalesce(r.trainer, 'seu personal') || '.'
            || case when r.online then ' Pague por Pix ou cartão no app.' else '' end, '/meu-personal?aba=personal'); n := n + 1;
      end if;
    end loop;
  end if;

  -- d) Personal: resumo de alunos sem treinar há 7 dias ou mais (segunda-feira, a partir das 9 h, uma vez por semana).
  if v_dow = 1 and v_hour between 9 and 20 then
    for r in
      select s.trainer_id, count(*) as qtd, string_agg(split_part(s.name, ' ', 1), ', ' order by s.name) as nomes
      from public.viva_pt_students s
      where s.status = 'active' and s.student_id is not null and not coalesce(s.is_demo, false) and coalesce(s.linked_at, s.created_at) < now() - interval '7 days'
        and not exists (select 1 from public.viva_pt_checkins c where c.student_link_id = s.id and c.done_on > v_today - 7)
      group by s.trainer_id
    loop
      if public.viva_pt_pref(r.trainer_id, 'inactivity') then
        perform public.viva_pt_push(r.trainer_id, 'pt:ina:' || r.trainer_id || ':' || v_today,
          case when r.qtd = 1 then '1 aluno sem treinar há 7 dias' else r.qtd || ' alunos sem treinar há 7 dias' end,
          left(r.nomes, 150) || '. Que tal mandar uma mensagem?', '/personal?aba=alunos'); n := n + 1;
      end if;
    end loop;
  end if;
  return n;
end $$;
revoke all on function public.viva_pt_enqueue_reminders() from public, anon, authenticated;

-- 4) O check-in semanal (Etapa 6) passa a respeitar a preferência do aluno.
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
    if public.viva_pt_pref(r.student_id, 'weekly') then
      perform public.viva_pt_push(r.student_id, 'pt:wk:rem:' || r.id || ':' || v_week, 'Como foi sua semana de treino?',
        'Responda o check-in rápido para ' || coalesce(split_part(r.display_name, ' ', 1), 'seu personal') || ' (1 minuto).', '/meu-personal?aba=feedbacks');
    end if;
  end loop;
end $$;
revoke all on function public.viva_pt_enqueue_weekly_checkin() from public, anon, authenticated;
