-- Avisos do Personal no celular (push), enviados pelo agendador de notificações (roda a cada minuto):
-- pedido de acesso, acesso liberado, treino novo, feedback do aluno, resposta do personal e plano vencendo.

-- 1) Novo tipo de notificação.
alter table public.viva_notification_deliveries drop constraint if exists viva_notification_deliveries_notification_type_check;
alter table public.viva_notification_deliveries add constraint viva_notification_deliveries_notification_type_check
  check (notification_type = any (array['morning','agenda','bill','test','evening','trial','report','activation','sale','personal']));

-- 2) Enfileira um aviso (uma vez por chave).
create or replace function public.viva_pt_push(p_user uuid, p_key text, p_title text, p_body text, p_url text)
returns void language sql security definer set search_path = '' as $$
  insert into public.viva_notification_deliveries (user_id, notification_type, dedupe_key, scheduled_for, title, body, target_url, payload, status)
  values (p_user, 'personal', p_key, now(), left(p_title, 120), left(p_body, 300), p_url, jsonb_build_object('type', 'personal'), 'pending')
  on conflict (dedupe_key) do nothing;
$$;
revoke all on function public.viva_pt_push(uuid, text, text, text, text) from public, anon, authenticated;

-- 3) Pedido de acesso (para o personal) e acesso liberado (para o aluno).
create or replace function public.viva_pt_students_notify()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_trainer text;
begin
  if new.pending_student_id is not null and (tg_op = 'INSERT' or old.pending_student_id is distinct from new.pending_student_id) then
    perform public.viva_pt_push(new.trainer_id, 'pt:req:' || new.id || ':' || new.pending_student_id, 'Novo pedido de acesso',
      coalesce(new.request_name, new.name) || ' quer treinar com você. Toque para autorizar.', '/personal');
  end if;
  if new.student_id is not null and (tg_op = 'INSERT' or old.student_id is distinct from new.student_id) then
    select display_name into v_trainer from public.viva_partner_profiles where user_id = new.trainer_id;
    perform public.viva_pt_push(new.student_id, 'pt:ok:' || new.id || ':' || new.student_id, 'Acesso liberado 💪',
      coalesce(split_part(v_trainer, ' ', 1), 'Seu personal') || ' liberou seu acesso. Seus treinos já estão na VIVA.', '/saude#personal');
  end if;
  return new;
exception when others then return new; -- aviso nunca impede o cadastro
end $$;
drop trigger if exists viva_pt_students_notify on public.viva_pt_students;
create trigger viva_pt_students_notify after insert or update of pending_student_id, student_id on public.viva_pt_students
  for each row execute function public.viva_pt_students_notify();

-- 4) Treino novo (rotina criada para um aluno com acesso).
create or replace function public.viva_pt_routines_notify()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_student uuid; v_trainer text;
begin
  select s.student_id into v_student from public.viva_pt_students s where s.id = new.student_link_id and s.status = 'active';
  if v_student is null or new.archived then return new; end if;
  select display_name into v_trainer from public.viva_partner_profiles where user_id = new.trainer_id;
  perform public.viva_pt_push(v_student, 'pt:routine:' || new.id, 'Treino novo do seu personal',
    coalesce(split_part(v_trainer, ' ', 1), 'Seu personal') || ' montou "' || new.name || '" para você.', '/saude#personal');
  return new;
exception when others then return new;
end $$;
drop trigger if exists viva_pt_routines_notify on public.viva_pt_routines;
create trigger viva_pt_routines_notify after insert on public.viva_pt_routines
  for each row execute function public.viva_pt_routines_notify();

-- 5) Feedback do aluno (para o personal) e resposta do personal (para o aluno).
create or replace function public.viva_pt_checkins_notify()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v public.viva_pt_students%rowtype; v_feel text;
begin
  select * into v from public.viva_pt_students where id = new.student_link_id;
  if new.feedback_at is not null and old.feedback_at is distinct from new.feedback_at then
    v_feel := case new.feeling when 'facil' then 'achou fácil' when 'ideal' then 'achou na medida' when 'dificil' then 'achou difícil' else 'contou como foi' end;
    perform public.viva_pt_push(new.trainer_id, 'pt:fb:' || new.id || ':' || extract(epoch from new.feedback_at)::bigint,
      split_part(v.name, ' ', 1) || ' ' || v_feel || ' o ' || coalesce(new.workout_name, 'treino') || case when new.pain then ' (sentiu dor)' else '' end,
      coalesce(nullif(new.comment, ''), 'Toque para ver e responder.'), '/personal/aluno/' || new.student_link_id);
  end if;
  if new.reply is not null and new.replied_at is not null and old.replied_at is distinct from new.replied_at and v.student_id is not null then
    perform public.viva_pt_push(v.student_id, 'pt:reply:' || new.id || ':' || extract(epoch from new.replied_at)::bigint,
      'Seu personal respondeu', new.reply, '/saude#personal');
  end if;
  return new;
exception when others then return new;
end $$;
drop trigger if exists viva_pt_checkins_notify on public.viva_pt_checkins;
create trigger viva_pt_checkins_notify after update of feedback_at, replied_at on public.viva_pt_checkins
  for each row execute function public.viva_pt_checkins_notify();

-- 6) Plano Personal vencendo (3 dias antes) e vencido (até 2 dias depois). Cartão renova sozinho: não avisa.
create or replace function public.viva_pt_enqueue_expiry()
returns integer language plpgsql security definer set search_path = '' as $$
declare r record; n integer := 0;
begin
  for r in
    select distinct on (s.user_id) s.user_id, s.current_period_end, s.payment_method, s.gateway
    from public.viva_subscriptions s
    join public.viva_partner_profiles p on p.user_id = s.user_id and p.status = 'approved'
    where s.plan_id = 'personal' and s.status in ('active','trialing','expired','canceled','cancelled')
      and s.current_period_end between now() - interval '2 days' and now() + interval '3 days'
    order by s.user_id, s.current_period_end desc
  loop
    -- Já tem outra assinatura Personal que vai além (renovou): nada a avisar.
    if exists (select 1 from public.viva_subscriptions x where x.user_id = r.user_id and x.plan_id = 'personal'
               and x.status in ('active','trialing') and x.current_period_end > r.current_period_end) then continue; end if;
    if r.payment_method = 'card' and r.gateway <> 'gift' and r.current_period_end > now() then continue; end if;
    if r.current_period_end > now() then
      perform public.viva_pt_push(r.user_id, 'pt:exp:' || r.user_id || ':' || to_char(r.current_period_end, 'YYYY-MM-DD'),
        'Seu Painel do Personal vence em ' || greatest(1, ceil(extract(epoch from r.current_period_end - now()) / 86400))::int || ' dia(s)',
        'Renove para seus alunos continuarem com você na VIVA. Toque para renovar pelo Pix.', '/personal');
    else
      perform public.viva_pt_push(r.user_id, 'pt:expd:' || r.user_id || ':' || to_char(r.current_period_end, 'YYYY-MM-DD'),
        'Seu Painel do Personal venceu',
        'Seus alunos e treinos estão guardados. Renove para voltar a editar e cadastrar alunos.', '/personal');
    end if;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.viva_pt_enqueue_expiry() from public, anon, authenticated;
