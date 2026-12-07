-- Fim do teste grátis do Pro: agora a venda é o Pro anual.
-- Ninguém novo pode começar o teste; quem já está no teste termina normalmente no prazo.
create or replace function public.viva_trial_status()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'eligible', false,
    'active', exists (select 1 from public.viva_subscriptions s where s.user_id = auth.uid() and s.gateway = 'trial' and s.status = 'trialing' and s.current_period_end > now()),
    'ends_at', (select max(s.current_period_end) from public.viva_subscriptions s where s.user_id = auth.uid() and s.gateway = 'trial' and s.status = 'trialing' and s.current_period_end > now()),
    'days', 7, 'credits', 60
  )
$$;
revoke all on function public.viva_trial_status() from public, anon;
grant execute on function public.viva_trial_status() to authenticated;

create or replace function public.viva_start_pro_trial()
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  raise exception 'trial_unavailable' using errcode = 'P0001';
end $$;
revoke all on function public.viva_start_pro_trial() from public, anon;
grant execute on function public.viva_start_pro_trial() to authenticated;
