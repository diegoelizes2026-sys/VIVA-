-- Teste grátis do Plano Personal: 7 dias, uma vez por conta, para personal com cadastro aprovado.
create or replace function public.viva_start_personal_trial() returns jsonb language plpgsql security definer set search_path to '' as $$
declare v_uid uuid := auth.uid(); v_end timestamptz;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtext('viva_pt_trial:'||v_uid));
  if not exists (select 1 from public.viva_partner_profiles where user_id = v_uid and status = 'approved') then
    return jsonb_build_object('ok', false, 'error', 'not_approved');
  end if;
  if exists (select 1 from public.viva_subscriptions where user_id = v_uid and plan_id = 'personal' and status <> 'pending') then
    return jsonb_build_object('ok', false, 'error', 'trial_used');
  end if;
  insert into public.viva_subscriptions(user_id, plan_id, status, billing_interval, gateway, current_period_start, current_period_end, external_reference)
  values (v_uid, 'personal', 'trialing', 'monthly', 'trial', now(), now() + interval '7 days', 'viva_trial_personal_'||v_uid)
  returning current_period_end into v_end;
  perform public.viva_sync_wallet(v_uid);
  return jsonb_build_object('ok', true, 'ends_at', v_end);
end $$;
revoke all on function public.viva_start_personal_trial() from public, anon;
grant execute on function public.viva_start_personal_trial() to authenticated;
