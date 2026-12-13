-- Plano "Personal": o personal aprovado assina por mês para usar o Painel do Personal (com o VIVA+ Pro incluso).
-- O aluno entra pelo link do personal e vê o personal e os treinos dentro da área Saúde da VIVA.

-- 1) Plano mensal do personal (não aparece na página de planos dos usuários; o preço é editável no painel admin).
insert into public.viva_plans (id, name, monthly_price_brl, annual_price_brl, daily_credits, max_output_tokens, history_messages, model_key,
  radar_enabled, voice_enabled, photo_enabled, priority_enabled, enabled, monthly_credits, signup_credits, history_days, rollover_credits, is_public, updated_at)
select 'personal', 'Personal', 49.90, 499.00, daily_credits, max_output_tokens, history_messages, model_key,
  radar_enabled, voice_enabled, photo_enabled, priority_enabled, true, monthly_credits, 0, history_days, rollover_credits, false, now()
from public.viva_plans where id = 'pro'
on conflict (id) do nothing;

-- 2) O personal tem a assinatura do plano Personal em dia?
create or replace function public.viva_pt_has_plan(p_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.viva_subscriptions where user_id = p_user and plan_id = 'personal'
    and status in ('active','trialing') and current_period_end > now());
$$;
revoke all on function public.viva_pt_has_plan(uuid) from public, anon;
grant execute on function public.viva_pt_has_plan(uuid) to authenticated;

-- 3) Painel liberado = cadastro aprovado + assinatura em dia (o admin sempre pode, para suporte e testes).
create or replace function public.viva_is_trainer()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.viva_partner_profiles where user_id = auth.uid() and status = 'approved')
    and (public.viva_pt_has_plan(auth.uid()) or public.viva_is_admin());
$$;
revoke all on function public.viva_is_trainer() from public, anon;
grant execute on function public.viva_is_trainer() to authenticated;

-- 4) Convite: só vale com a assinatura do personal em dia. Quem entra pelo link vai direto para a Saúde
--    (a conversa de boas-vindas financeira fica para quando a pessoa quiser).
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
  if v_link.student_id is null and not public.viva_pt_has_plan(v_link.trainer_id) then
    raise exception 'trainer_inactive' using errcode = 'P0001';
  end if;
  update public.viva_pt_students set student_id = v_uid, linked_at = coalesce(linked_at, now()), updated_at = now() where id = v_link.id;
  insert into public.viva_onboarding (user_id, kind, status, started_at, updated_at)
  values (v_uid, 'finance', 'skipped', now(), now())
  on conflict (user_id, kind) do nothing;
  return jsonb_build_object('ok', true, 'link_id', v_link.id);
end $$;
revoke all on function public.viva_pt_accept_invite(text) from public, anon;
grant execute on function public.viva_pt_accept_invite(text) to authenticated;
