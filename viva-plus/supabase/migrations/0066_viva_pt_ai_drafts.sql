-- Etapa 9 — VIVA+ IA: o treino feito pela IA entra como RASCUNHO. O aluno só vê depois que o personal revisa e libera.
-- Também guarda as versões geradas pela IA (só o personal dono vê) para comparar e gerar novas versões.
-- Fichas existentes não mudam: todas continuam liberadas (draft = false).

-- 1) Ficha em rascunho.
alter table public.viva_pt_routines add column if not exists draft boolean not null default false;
alter table public.viva_pt_routines add column if not exists published_at timestamptz;

-- O aluno não enxerga rascunho (nem a ficha, nem os treinos e exercícios dela).
drop policy if exists viva_pt_routines_student on public.viva_pt_routines;
create policy viva_pt_routines_student on public.viva_pt_routines for select to authenticated
  using (not archived and not draft and public.viva_pt_is_my_link(student_link_id));

create or replace function public.viva_pt_can_see_routine(p_routine uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.viva_pt_routines r join public.viva_pt_students s on s.id = r.student_link_id
    where r.id = p_routine and not r.archived and not r.draft and s.student_id = auth.uid() and s.status = 'active');
$$;

-- Aviso de "treino novo" só quando o aluno pode ver: ao criar já liberada, ou no momento em que o personal libera.
create or replace function public.viva_pt_routines_notify()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_student uuid; v_trainer text;
begin
  if new.archived or new.draft then return new; end if;
  if tg_op = 'UPDATE' and not (old.draft and not new.draft) then return new; end if;
  select s.student_id into v_student from public.viva_pt_students s where s.id = new.student_link_id and s.status = 'active';
  if v_student is null then return new; end if;
  select display_name into v_trainer from public.viva_partner_profiles where user_id = new.trainer_id;
  perform public.viva_pt_push(v_student, 'pt:routine:' || new.id, 'Treino novo do seu personal',
    coalesce(split_part(v_trainer, ' ', 1), 'Seu personal') || ' montou "' || new.name || '" para você.', '/saude#personal');
  return new;
exception when others then return new;
end $$;
drop trigger if exists viva_pt_routines_notify on public.viva_pt_routines;
create trigger viva_pt_routines_notify after insert or update of draft on public.viva_pt_routines
  for each row execute function public.viva_pt_routines_notify();

-- Histórico: registra quando a ficha é liberada para o aluno.
create or replace function public.viva_pt_routines_draft_log()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and old.draft and not new.draft then
    perform public.viva_pt_log(new.trainer_id, new.id, 'Liberada para o aluno', 'Rascunho revisado e aprovado pelo personal');
  elsif tg_op = 'UPDATE' and not old.draft and new.draft then
    perform public.viva_pt_log(new.trainer_id, new.id, 'Voltou para rascunho', 'O aluno deixou de ver esta ficha');
  end if;
  return new;
end $$;
drop trigger if exists viva_pt_routines_draft_log on public.viva_pt_routines;
create trigger viva_pt_routines_draft_log after update of draft on public.viva_pt_routines
  for each row execute function public.viva_pt_routines_draft_log();

-- published_at é preenchido pelo banco.
create or replace function public.viva_pt_routines_publish_stamp()
returns trigger language plpgsql set search_path = '' as $$
begin
  if not new.draft and (tg_op = 'INSERT' or old.draft) then new.published_at := now(); end if;
  if new.draft then new.published_at := null; end if;
  return new;
end $$;
drop trigger if exists viva_pt_routines_publish_stamp on public.viva_pt_routines;
create trigger viva_pt_routines_publish_stamp before insert or update of draft on public.viva_pt_routines
  for each row execute function public.viva_pt_routines_publish_stamp();

-- Check-in do aluno: não vale para treino de rascunho (mesma função de antes + "not r.draft").
create or replace function public.viva_pt_checkin(p_workout uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_w record; v_today date := (now() at time zone 'America/Fortaleza')::date; v_id uuid;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  select w.id, w.name, r.trainer_id, r.student_link_id into v_w
    from public.viva_pt_workouts w join public.viva_pt_routines r on r.id = w.routine_id
    join public.viva_pt_students s on s.id = r.student_link_id
    where w.id = p_workout and not r.archived and not r.draft and s.student_id = v_uid and s.status = 'active';
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  select id into v_id from public.viva_pt_checkins where student_link_id = v_w.student_link_id and workout_id = v_w.id and done_on = v_today limit 1;
  if v_id is not null then return jsonb_build_object('ok', true, 'already', true, 'checkin_id', v_id); end if;
  insert into public.viva_pt_checkins(trainer_id, student_link_id, workout_id, workout_name, done_on, source)
  values (v_w.trainer_id, v_w.student_link_id, v_w.id, v_w.name, v_today, 'aluno') returning id into v_id;
  return jsonb_build_object('ok', true, 'already', false, 'checkin_id', v_id);
end $$;
revoke all on function public.viva_pt_checkin(uuid) from public, anon;
grant execute on function public.viva_pt_checkin(uuid) to authenticated;

-- 2) Versões geradas pela IA (rascunhos que ainda não viraram ficha). Gravadas pelo servidor; só o personal dono lê.
create table if not exists public.viva_pt_ai_drafts (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references auth.users(id) on delete cascade,
  student_link_id uuid references public.viva_pt_students(id) on delete cascade,
  kind text not null default 'new' check (kind in ('new','version','adjust','evolve')),
  params jsonb not null default '{}' check (octet_length(params::text) <= 8000),
  draft jsonb not null check (octet_length(draft::text) <= 40000),
  routine_id uuid references public.viva_pt_routines(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists viva_pt_ai_drafts_trainer on public.viva_pt_ai_drafts(trainer_id, student_link_id, created_at desc);
alter table public.viva_pt_ai_drafts enable row level security;
drop policy if exists viva_pt_ai_drafts_trainer on public.viva_pt_ai_drafts;
create policy viva_pt_ai_drafts_trainer on public.viva_pt_ai_drafts for select to authenticated using ((select auth.uid()) = trainer_id);
revoke all on public.viva_pt_ai_drafts from anon, authenticated;
grant select on public.viva_pt_ai_drafts to authenticated;

-- Personal marca qual versão virou ficha (só a própria versão e a própria ficha).
create or replace function public.viva_pt_ai_draft_used(p_draft uuid, p_routine uuid)
returns void language sql security definer set search_path = '' as $$
  update public.viva_pt_ai_drafts d set routine_id = p_routine
  where d.id = p_draft and d.trainer_id = auth.uid()
    and exists (select 1 from public.viva_pt_routines r where r.id = p_routine and r.trainer_id = auth.uid());
$$;
revoke all on function public.viva_pt_ai_draft_used(uuid, uuid) from public, anon;
grant execute on function public.viva_pt_ai_draft_used(uuid, uuid) to authenticated;

-- 3) Lembrete de treino do dia (Etapa 8) ignora fichas em rascunho.
create or replace function public.viva_pt_enqueue_reminders()
returns integer language plpgsql security definer set search_path = '' as $$
declare v_now timestamp := now() at time zone 'America/Fortaleza'; v_today date := (now() at time zone 'America/Fortaleza')::date;
  v_dow int := extract(isodow from now() at time zone 'America/Fortaleza')::int; v_hour int := extract(hour from now() at time zone 'America/Fortaleza')::int;
  r record; n int := 0;
begin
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

  for r in
    select distinct on (s.id) s.id, s.student_id, w.name, coalesce(np.workout_time, '07:00'::time) as at
    from public.viva_pt_students s
    join public.viva_pt_routines rt on rt.student_link_id = s.id and not rt.archived and not rt.draft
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
