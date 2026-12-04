-- Etapa 10 — Página de vendas e relatórios.
-- 1) Planos que o personal vende (presencial, online ou híbrido), mostrados na página pública /p/<nome> com link de contratação.
-- 2) Despesas do personal, para o relatório mostrar receita, despesas e resultado do mês.
-- Nada existente muda.

-- 1) Planos à venda.
create table if not exists public.viva_pt_offers (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 60),
  mode text not null default 'presencial' check (mode in ('presencial','online','hibrido')),
  description text check (description is null or char_length(description) <= 500),
  price_cents integer not null check (price_cents between 0 and 10000000),
  billing text not null default 'mensal' check (billing in ('mensal','trimestral','semestral','anual','unico')),
  sessions_per_week smallint check (sessions_per_week is null or sessions_per_week between 1 and 7),
  session_min smallint check (session_min is null or session_min between 15 and 240),
  benefits text[] not null default '{}' check (cardinality(benefits) <= 8),
  contract_url text check (contract_url is null or char_length(contract_url) between 12 and 300 and contract_url ~ '^https://[^\s<>"]+$'),
  published boolean not null default true,
  highlight boolean not null default false,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists viva_pt_offers_trainer on public.viva_pt_offers(trainer_id, position);
alter table public.viva_pt_offers enable row level security;
drop policy if exists viva_pt_offers_own on public.viva_pt_offers;
create policy viva_pt_offers_own on public.viva_pt_offers for all to authenticated
  using ((select auth.uid()) = trainer_id) with check ((select auth.uid()) = trainer_id and public.viva_is_trainer());
revoke all on public.viva_pt_offers from anon, authenticated;
grant select, delete on public.viva_pt_offers to authenticated;
grant insert (name, mode, description, price_cents, billing, sessions_per_week, session_min, benefits, contract_url, published, highlight, position) on public.viva_pt_offers to authenticated;
grant update (name, mode, description, price_cents, billing, sessions_per_week, session_min, benefits, contract_url, published, highlight, position, updated_at) on public.viva_pt_offers to authenticated;

-- Limpa os benefícios (sem vazios, até 80 letras cada), limita a 12 planos e mantém um só destaque.
create or replace function public.viva_pt_offers_before()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.name := btrim(new.name);
  new.description := nullif(btrim(coalesce(new.description, '')), '');
  new.contract_url := nullif(btrim(coalesce(new.contract_url, '')), '');
  select coalesce(array_agg(left(btrim(b), 80) order by o), '{}') into new.benefits
    from unnest(new.benefits) with ordinality as t(b, o) where btrim(coalesce(b, '')) <> '';
  if tg_op = 'INSERT' and (select count(*) from public.viva_pt_offers where trainer_id = new.trainer_id) >= 12 then
    raise exception 'offers_limit' using errcode = 'P0001', hint = 'Até 12 planos.';
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists viva_pt_offers_before on public.viva_pt_offers;
create trigger viva_pt_offers_before before insert or update on public.viva_pt_offers for each row execute function public.viva_pt_offers_before();

create or replace function public.viva_pt_offers_one_highlight()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.highlight then update public.viva_pt_offers set highlight = false where trainer_id = new.trainer_id and id <> new.id and highlight; end if;
  return new;
end $$;
drop trigger if exists viva_pt_offers_one_highlight on public.viva_pt_offers;
create trigger viva_pt_offers_one_highlight after insert or update of highlight on public.viva_pt_offers for each row execute function public.viva_pt_offers_one_highlight();

-- Página pública: só os planos publicados de personal aprovado e com o Painel do Personal ativo.
create or replace function public.viva_partner_public_offers(p_slug text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'name', o.name, 'mode', o.mode, 'description', o.description, 'price_cents', o.price_cents,
      'billing', o.billing, 'sessions_per_week', o.sessions_per_week, 'session_min', o.session_min, 'benefits', o.benefits,
      'contract_url', o.contract_url, 'highlight', o.highlight) order by o.position, o.price_cents), '[]'::jsonb)
  from public.viva_pt_offers o join public.viva_partner_profiles p on p.user_id = o.trainer_id
  where p.slug = lower(left(p_slug, 40)) and p.status = 'approved' and o.published and public.viva_pt_has_plan(p.user_id);
$$;
revoke all on function public.viva_partner_public_offers(text) from public;
grant execute on function public.viva_partner_public_offers(text) to anon, authenticated;

-- 2) Despesas do personal (só ele vê).
create table if not exists public.viva_pt_expenses (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  spent_on date not null default ((now() at time zone 'America/Fortaleza')::date),
  description text not null check (char_length(btrim(description)) between 2 and 80),
  category text not null default 'outros' check (category in ('aluguel','equipamentos','transporte','marketing','impostos','software','cursos','outros')),
  amount_cents integer not null check (amount_cents between 1 and 100000000),
  created_at timestamptz not null default now()
);
create index if not exists viva_pt_expenses_trainer on public.viva_pt_expenses(trainer_id, spent_on desc);
alter table public.viva_pt_expenses enable row level security;
drop policy if exists viva_pt_expenses_own on public.viva_pt_expenses;
create policy viva_pt_expenses_own on public.viva_pt_expenses for all to authenticated
  using ((select auth.uid()) = trainer_id) with check ((select auth.uid()) = trainer_id and public.viva_is_trainer());
revoke all on public.viva_pt_expenses from anon, authenticated;
grant select, delete on public.viva_pt_expenses to authenticated;
grant insert (spent_on, description, category, amount_cents) on public.viva_pt_expenses to authenticated;
grant update (spent_on, description, category, amount_cents) on public.viva_pt_expenses to authenticated;
