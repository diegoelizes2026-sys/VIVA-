-- Admin da VIVA usando o Painel do Personal (testes/suporte): conta como plano em dia e sem limite prático de alunos.
-- Antes: o admin abria o painel, mas o limite era 0 ("Turma cheia 0 de 0") e os convites dele ficavam "pausados".
create or replace function public.viva_pt_has_plan(p_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.viva_subscriptions where user_id = p_user and plan_id = 'personal'
      and status in ('active','trialing') and current_period_end > now())
    or exists (select 1 from public.viva_admin_users a where a.user_id = p_user);
$$;
revoke all on function public.viva_pt_has_plan(uuid) from public, anon;
grant execute on function public.viva_pt_has_plan(uuid) to authenticated;

create or replace function public.viva_pt_capacity(p_trainer uuid)
returns integer language sql stable security definer set search_path = '' as $$
  select case
    when exists (select 1 from public.viva_admin_users a where a.user_id = p_trainer) then 1000
    when not public.viva_pt_has_plan(p_trainer) then 0
    else coalesce((select sum(coalesce(pl.pt_students, 0)) from public.viva_subscriptions s join public.viva_plans pl on pl.id = s.plan_id
        where s.user_id = p_trainer and s.plan_id in ('personal','personal_extra') and s.status in ('active','trialing') and s.current_period_end > now()), 0)::integer
      + coalesce((select extra_students from public.viva_pt_capacity_overrides where trainer_id = p_trainer), 0) end;
$$;
revoke all on function public.viva_pt_capacity(uuid) from public, anon;
grant execute on function public.viva_pt_capacity(uuid) to authenticated;
