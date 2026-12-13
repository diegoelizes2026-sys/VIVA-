-- Limite de alunos do personal: o plano Personal inclui 10 alunos ativos; para cadastrar mais, o personal
-- assina pacotes de +10 alunos (R$ 19,90/mês cada, editável no admin). O admin pode liberar o painel e
-- alunos extras de presente (ex.: para um familiar), sem cobrança. Nada muda para os usuários comuns.

-- 1) Quantos alunos cada plano libera.
alter table public.viva_plans add column if not exists pt_students integer check (pt_students is null or pt_students between 0 and 10000);
update public.viva_plans set pt_students = 10 where id = 'personal' and pt_students is null;

-- Pacote "+10 alunos" (mesmos recursos do Pro para não rebaixar a conta do personal ao renovar).
insert into public.viva_plans (id, name, monthly_price_brl, annual_price_brl, daily_credits, max_output_tokens, history_messages, model_key,
  radar_enabled, voice_enabled, photo_enabled, priority_enabled, enabled, monthly_credits, signup_credits, history_days, rollover_credits, is_public, pt_students, updated_at)
select 'personal_extra', '+10 alunos', 19.90, 199.00, daily_credits, max_output_tokens, history_messages, model_key,
  radar_enabled, voice_enabled, photo_enabled, priority_enabled, true, monthly_credits, 0, history_days, rollover_credits, false, 10, now()
from public.viva_plans where id = 'pro'
on conflict (id) do nothing;

-- 2) Alunos extras liberados pelo admin (presente).
create table if not exists public.viva_pt_capacity_overrides (
  trainer_id uuid primary key references auth.users(id) on delete cascade,
  extra_students integer not null default 0 check (extra_students between 0 and 10000),
  note text check (note is null or char_length(note) <= 200),
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.viva_pt_capacity_overrides enable row level security;
revoke all on public.viva_pt_capacity_overrides from anon, authenticated;

-- 3) Capacidade = soma dos planos Personal/+10 ativos (pagos ou presente) + extra do admin. Sem o Personal em dia, zero.
create or replace function public.viva_pt_capacity(p_trainer uuid)
returns integer language sql stable security definer set search_path = '' as $$
  select case when not public.viva_pt_has_plan(p_trainer) then 0 else
    coalesce((select sum(coalesce(pl.pt_students, 0)) from public.viva_subscriptions s join public.viva_plans pl on pl.id = s.plan_id
      where s.user_id = p_trainer and s.plan_id in ('personal','personal_extra') and s.status in ('active','trialing') and s.current_period_end > now()), 0)::integer
    + coalesce((select extra_students from public.viva_pt_capacity_overrides where trainer_id = p_trainer), 0) end;
$$;
revoke all on function public.viva_pt_capacity(uuid) from public, anon;
grant execute on function public.viva_pt_capacity(uuid) to authenticated;

-- Painel: quantos alunos ativos e qual o limite.
create or replace function public.viva_pt_my_capacity()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('used', (select count(*) from public.viva_pt_students where trainer_id = auth.uid() and status = 'active'),
    'limit', public.viva_pt_capacity(auth.uid()));
$$;
revoke all on function public.viva_pt_my_capacity() from public, anon;
grant execute on function public.viva_pt_my_capacity() to authenticated;

-- 4) Trava: não passa do limite de alunos ativos (cadastro, reativação e pedido pelo link geral).
create or replace function public.viva_pt_students_limit()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_used integer;
begin
  if new.status <> 'active' then return new; end if;
  if tg_op = 'UPDATE' and old.status = 'active' then return new; end if;
  perform pg_advisory_xact_lock(hashtext('viva_pt_limit:' || new.trainer_id::text));
  select count(*) into v_used from public.viva_pt_students where trainer_id = new.trainer_id and status = 'active' and id <> new.id;
  if v_used >= public.viva_pt_capacity(new.trainer_id) then
    raise exception 'student_limit' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists viva_pt_students_limit on public.viva_pt_students;
create trigger viva_pt_students_limit before insert or update of status on public.viva_pt_students
  for each row execute function public.viva_pt_students_limit();

-- 5) Admin: liberar o Painel do Personal de presente (N dias) e alunos extras. Aprova o cadastro de personal se estiver pendente.
create or replace function public.viva_admin_grant_personal(p_user_id uuid, p_days integer, p_extra_students integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_days integer := least(greatest(coalesce(p_days, 30), 1), 366); v_extra integer := least(greatest(coalesce(p_extra_students, 0), 0), 10000);
  v_gift public.viva_subscriptions%rowtype; v_end timestamptz; v_status text;
begin
  if not public.viva_is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select status into v_status from public.viva_partner_profiles where user_id = p_user_id;
  if v_status is null then raise exception 'no_partner_profile' using errcode = 'P0001'; end if;
  if v_status <> 'approved' then
    update public.viva_partner_profiles set status = 'approved', approved_at = coalesce(approved_at, now()), updated_at = now() where user_id = p_user_id;
  end if;
  select * into v_gift from public.viva_subscriptions where user_id = p_user_id and plan_id = 'personal' and gateway = 'gift' and status = 'active' and current_period_end > now()
    order by current_period_end desc limit 1;
  if found then
    update public.viva_subscriptions set current_period_end = current_period_end + make_interval(days => v_days), updated_at = now()
      where id = v_gift.id returning current_period_end into v_end;
  else
    insert into public.viva_subscriptions(user_id, plan_id, status, billing_interval, gateway, current_period_start, current_period_end, external_reference)
    values (p_user_id, 'personal', 'active', 'monthly', 'gift', now(), now() + make_interval(days => v_days), 'viva_gift_personal_'||p_user_id||'_'||extract(epoch from now())::bigint)
    returning current_period_end into v_end;
  end if;
  insert into public.viva_pt_capacity_overrides(trainer_id, extra_students, note, updated_by, updated_at)
  values (p_user_id, v_extra, 'Liberado pelo admin', auth.uid(), now())
  on conflict (trainer_id) do update set extra_students = excluded.extra_students, updated_by = excluded.updated_by, updated_at = now();
  perform public.viva_sync_wallet(p_user_id);
  return jsonb_build_object('ok', true, 'ends_at', v_end, 'limit', public.viva_pt_capacity(p_user_id));
end $$;
revoke all on function public.viva_admin_grant_personal(uuid, integer, integer) from public, anon;
grant execute on function public.viva_admin_grant_personal(uuid, integer, integer) to authenticated;
