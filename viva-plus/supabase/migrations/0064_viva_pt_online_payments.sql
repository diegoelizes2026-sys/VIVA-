-- Etapa 7 — Financeiro: o aluno paga a mensalidade pelo app (Pix ou cartão) direto na conta Mercado Pago do personal.
-- Nada é simulado: a mensalidade só vira "paga" quando o Mercado Pago confirma (webhook + consulta à API com o token do personal).
-- O controle manual de hoje ("Recebi" / "Desfazer") continua igual. A tabela viva_pt_payments não muda.

-- 1) Conta Mercado Pago conectada pelo personal (OAuth). Tokens criptografados pelo servidor; nenhum usuário lê esta tabela.
create table if not exists public.viva_pt_mp_accounts (
  trainer_id uuid primary key references auth.users(id) on delete cascade,
  mp_user_id text not null unique,
  token_enc text not null,
  refresh_enc text,
  public_key text,
  expires_at timestamptz,
  live_mode boolean not null default true,
  status text not null default 'active' check (status in ('active','expired')),
  connected_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.viva_pt_mp_accounts enable row level security;
revoke all on public.viva_pt_mp_accounts from anon, authenticated;

-- Estado do login no Mercado Pago (protege o retorno do OAuth). Só o servidor usa.
create table if not exists public.viva_pt_mp_oauth_states (
  state text primary key check (char_length(state) between 32 and 128),
  trainer_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.viva_pt_mp_oauth_states enable row level security;
revoke all on public.viva_pt_mp_oauth_states from anon, authenticated;

-- 2) Cobranças feitas pelo app (uma mensalidade pode ter várias tentativas). Só o servidor grava.
create table if not exists public.viva_pt_charges (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references public.viva_pt_payments(id) on delete cascade,
  trainer_id uuid not null references auth.users(id) on delete cascade,
  student_link_id uuid not null references public.viva_pt_students(id) on delete cascade,
  method text not null check (method in ('pix','card')),
  status text not null default 'pending' check (status in ('pending','in_process','approved','rejected','cancelled','refunded')),
  amount_cents integer not null check (amount_cents between 1 and 10000000),
  gateway_payment_id text unique,
  checkout_url text,
  pix_qr_code text,
  pix_qr_code_base64 text,
  pix_expires_at timestamptz,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists viva_pt_charges_payment on public.viva_pt_charges(payment_id, created_at desc);
create index if not exists viva_pt_charges_trainer on public.viva_pt_charges(trainer_id, created_at desc);
alter table public.viva_pt_charges enable row level security;
drop policy if exists viva_pt_charges_trainer on public.viva_pt_charges;
create policy viva_pt_charges_trainer on public.viva_pt_charges for select to authenticated using (public.viva_pt_owns_link(student_link_id));
drop policy if exists viva_pt_charges_student on public.viva_pt_charges;
create policy viva_pt_charges_student on public.viva_pt_charges for select to authenticated using (public.viva_pt_is_my_link(student_link_id));
revoke all on public.viva_pt_charges from anon, authenticated;
grant select (id, payment_id, student_link_id, method, status, amount_cents, checkout_url, pix_qr_code, pix_qr_code_base64, pix_expires_at, approved_at, created_at) on public.viva_pt_charges to authenticated;

-- 3) O personal vê se a conta está conectada (sem nunca ver tokens).
create or replace function public.viva_pt_mp_my_status()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce((select jsonb_build_object('connected', a.status = 'active', 'status', a.status, 'connected_at', a.connected_at, 'live_mode', a.live_mode)
    from public.viva_pt_mp_accounts a where a.trainer_id = auth.uid()), jsonb_build_object('connected', false));
$$;
revoke all on function public.viva_pt_mp_my_status() from public, anon;
grant execute on function public.viva_pt_mp_my_status() to authenticated;

-- O aluno (ou o personal) sabe se dá para pagar pelo app naquele vínculo.
create or replace function public.viva_pt_accepts_online(p_link uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select (public.viva_pt_is_my_link(p_link) or public.viva_pt_owns_link(p_link)) and exists (
    select 1 from public.viva_pt_students s join public.viva_pt_mp_accounts a on a.trainer_id = s.trainer_id and a.status = 'active' where s.id = p_link);
$$;
revoke all on function public.viva_pt_accepts_online(uuid) from public, anon;
grant execute on function public.viva_pt_accepts_online(uuid) to authenticated;

-- 4) Confirmação do Mercado Pago (chamada só pelo servidor, depois de consultar o pagamento na API com o token do personal).
create or replace function public.viva_pt_charge_settle(p_charge uuid, p_status text, p_gateway_id text, p_approved_at timestamptz)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.viva_pt_charges%rowtype; s public.viva_pt_students%rowtype; v_amount text; v_day date;
begin
  if p_status not in ('pending','in_process','approved','rejected','cancelled','refunded') then raise exception 'bad status'; end if;
  select * into c from public.viva_pt_charges where id = p_charge for update;
  if not found then raise exception 'charge not found'; end if;
  -- Avisos fora de ordem: depois de aprovada, só o estorno muda a cobrança; depois de estornada, nada muda.
  if (c.status = 'approved' and p_status not in ('approved','refunded')) or c.status = 'refunded' then
    return jsonb_build_object('ok', true, 'from', c.status, 'to', c.status, 'ignored', true);
  end if;
  select * into s from public.viva_pt_students where id = c.student_link_id;
  v_amount := 'R$ ' || translate(to_char(c.amount_cents / 100.0, 'FM999G999G990D00'), ',.', '.,');
  update public.viva_pt_charges set status = p_status, gateway_payment_id = coalesce(gateway_payment_id, p_gateway_id),
    approved_at = case when p_status = 'approved' then coalesce(approved_at, p_approved_at, now()) else approved_at end, updated_at = now()
  where id = p_charge;
  if p_status = 'approved' and c.status <> 'approved' then
    v_day := (coalesce(p_approved_at, now()) at time zone 'America/Fortaleza')::date;
    update public.viva_pt_payments set paid_on = coalesce(paid_on, v_day) where id = c.payment_id;
    perform public.viva_pt_push(c.trainer_id, 'pt:pay:ok:' || c.id, 'Pagamento recebido 💰', split_part(s.name, ' ', 1) || ' pagou ' || v_amount || ' pelo app.', '/personal/aluno/' || s.id || '?aba=financeiro');
    if s.student_id is not null then perform public.viva_pt_push(s.student_id, 'pt:pay:okst:' || c.id, 'Pagamento confirmado ✅', 'Sua mensalidade de ' || v_amount || ' foi confirmada.', '/meu-personal?aba=personal'); end if;
  elsif p_status = 'refunded' and c.status = 'approved' then
    update public.viva_pt_payments set paid_on = null where id = c.payment_id;
    perform public.viva_pt_push(c.trainer_id, 'pt:pay:rf:' || c.id, 'Pagamento estornado', 'O pagamento de ' || v_amount || ' de ' || split_part(s.name, ' ', 1) || ' foi estornado. A mensalidade voltou para em aberto.', '/personal/aluno/' || s.id || '?aba=financeiro');
  end if;
  return jsonb_build_object('ok', true, 'from', c.status, 'to', p_status);
end $$;
revoke all on function public.viva_pt_charge_settle(uuid, text, text, timestamptz) from public, anon, authenticated;
