-- Taxa da VIVA+ sobre as mensalidades pagas pelo app (Pix ou cartão pelo Mercado Pago).
-- Começa em 0% e passa a 3% em 04/01/2027 (30 dias de aviso). Pagamentos marcados com "Recebi" não têm taxa.
-- A taxa é descontada pelo próprio Mercado Pago na hora do pagamento e cai na conta da VIVA+.

-- 1) Tabela de taxas com data de início (guarda o histórico; mudar a taxa = nova linha).
create table if not exists public.viva_pt_platform_fees (
  id uuid primary key default gen_random_uuid(),
  fee_bps integer not null check (fee_bps between 0 and 3000), -- 300 = 3%
  effective_at timestamptz not null unique,
  created_at timestamptz not null default now()
);
alter table public.viva_pt_platform_fees enable row level security;
revoke all on public.viva_pt_platform_fees from anon, authenticated;
insert into public.viva_pt_platform_fees(fee_bps, effective_at) values
  (0, '2020-01-01 00:00:00-03'),
  (300, '2027-01-04 00:00:00-03')
on conflict (effective_at) do nothing;

-- Taxa válida num momento (usada pelo servidor ao criar a cobrança).
create or replace function public.viva_pt_fee_bps_at(p_at timestamptz)
returns integer language sql stable security definer set search_path = '' as $$
  select coalesce((select fee_bps from public.viva_pt_platform_fees where effective_at <= p_at order by effective_at desc limit 1), 0);
$$;
revoke all on function public.viva_pt_fee_bps_at(timestamptz) from public, anon, authenticated;
grant execute on function public.viva_pt_fee_bps_at(timestamptz) to service_role;

-- Personal: taxa de hoje e a próxima mudança (para mostrar no painel).
create or replace function public.viva_pt_fee_info()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('current_bps', public.viva_pt_fee_bps_at(now()),
    'next_bps', (select fee_bps from public.viva_pt_platform_fees where effective_at > now() order by effective_at limit 1),
    'next_at', (select effective_at from public.viva_pt_platform_fees where effective_at > now() order by effective_at limit 1));
$$;
revoke all on function public.viva_pt_fee_info() from public, anon;
grant execute on function public.viva_pt_fee_info() to authenticated;

-- 2) Cada cobrança guarda a taxa aplicada (o aluno não vê esta coluna).
alter table public.viva_pt_charges add column if not exists fee_cents integer not null default 0 check (fee_cents >= 0);

-- Personal: taxas da VIVA+ nas mensalidades pagas pelo app, para o relatório mostrar o líquido.
create or replace function public.viva_pt_my_app_fees(p_from date)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('on', (c.approved_at at time zone 'America/Fortaleza')::date, 'fee_cents', c.fee_cents) order by c.approved_at), '[]'::jsonb)
  from public.viva_pt_charges c
  where c.trainer_id = auth.uid() and c.status = 'approved' and c.fee_cents > 0 and c.approved_at >= (p_from::timestamp at time zone 'America/Fortaleza');
$$;
revoke all on function public.viva_pt_my_app_fees(date) from public, anon;
grant execute on function public.viva_pt_my_app_fees(date) to authenticated;

-- 3) Aviso aos personais aprovados (uma vez só).
select public.viva_pt_push(p.user_id, 'pt:fee:2027-01-04:' || p.user_id,
  'Novidade no pagamento pelo app',
  'A partir de 04/01/2027, a VIVA+ fica com 3% de cada mensalidade paga pelo app (Pix ou cartão). Pagamentos marcados com “Recebi” continuam sem taxa.',
  '/personal')
from public.viva_partner_profiles p where p.status = 'approved';
