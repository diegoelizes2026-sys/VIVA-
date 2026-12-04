-- Personal autoriza o acesso: quem entra pelo link (do aluno ou o link geral do personal) vira um PEDIDO;
-- o aluno só vê o personal e os treinos depois que o personal autoriza.
-- Usuários da VIVA sem personal não mudam em nada (nada disso aparece para eles).

-- 1) Pedido pendente na ficha do aluno (o vínculo de verdade continua em student_id, só depois de autorizado).
alter table public.viva_pt_students add column if not exists pending_student_id uuid references auth.users(id) on delete set null;
alter table public.viva_pt_students add column if not exists requested_at timestamptz;
alter table public.viva_pt_students add column if not exists request_name text;
alter table public.viva_pt_students add column if not exists request_email text;
alter table public.viva_pt_students add column if not exists origin text not null default 'invite';
-- Quando o aluno autorizou o personal a ver os treinos, a frequência, as avaliações e a foto dele (LGPD).
alter table public.viva_pt_students add column if not exists share_consent_at timestamptz;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'viva_pt_students_origin_check') then
    alter table public.viva_pt_students add constraint viva_pt_students_origin_check check (origin in ('invite','link'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'viva_pt_students_request_check') then
    alter table public.viva_pt_students add constraint viva_pt_students_request_check
      check ((request_name is null or char_length(request_name) <= 120) and (request_email is null or char_length(request_email) <= 200));
  end if;
end $$;
create index if not exists viva_pt_students_pending on public.viva_pt_students(trainer_id) where pending_student_id is not null;
create unique index if not exists viva_pt_students_pending_pair on public.viva_pt_students(trainer_id, pending_student_id) where pending_student_id is not null;

-- 2) Link geral do personal (um só para todos os alunos).
create table if not exists public.viva_pt_join_codes (
  trainer_id uuid primary key references auth.users(id) on delete cascade,
  code text not null unique check (code ~ '^[A-Z0-9]{8}$'),
  created_at timestamptz not null default now()
);
alter table public.viva_pt_join_codes enable row level security;
drop policy if exists viva_pt_join_codes_own on public.viva_pt_join_codes;
create policy viva_pt_join_codes_own on public.viva_pt_join_codes for select to authenticated using ((select auth.uid()) = trainer_id);
revoke all on public.viva_pt_join_codes from anon, authenticated;
grant select on public.viva_pt_join_codes to authenticated;

create or replace function public.viva_pt_my_join_code()
returns text language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_code text;
begin
  if v_uid is null or not public.viva_is_trainer() then raise exception 'forbidden' using errcode = '42501'; end if;
  select code into v_code from public.viva_pt_join_codes where trainer_id = v_uid;
  while v_code is null loop
    v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
    begin
      insert into public.viva_pt_join_codes(trainer_id, code) values (v_uid, v_code);
    exception when unique_violation then
      select code into v_code from public.viva_pt_join_codes where trainer_id = v_uid; -- outro pedido criou primeiro
    end;
  end loop;
  return v_code;
end $$;
revoke all on function public.viva_pt_my_join_code() from public, anon;
grant execute on function public.viva_pt_my_join_code() to authenticated;

-- 3) Página do link: dados públicos do personal e a situação de quem está olhando.
create or replace function public.viva_pt_invite_info(p_code text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_code text := upper(btrim(coalesce(p_code, ''))); v_uid uuid := auth.uid(); v_trainer uuid; v_kind text; v_state text := 'new'; v_s public.viva_pt_students%rowtype; v jsonb;
begin
  select * into v_s from public.viva_pt_students where invite_code = v_code;
  if found then
    v_trainer := v_s.trainer_id; v_kind := 'invite';
    v_state := case when v_s.student_id = v_uid then 'approved'
                    when v_s.pending_student_id = v_uid then 'pending'
                    when v_s.student_id is not null or v_s.pending_student_id is not null then 'used'
                    else 'new' end;
  else
    select trainer_id into v_trainer from public.viva_pt_join_codes where code = v_code;
    if v_trainer is null then return jsonb_build_object('ok', false); end if;
    v_kind := 'link';
    if v_uid is not null then
      v_state := case when exists (select 1 from public.viva_pt_students where trainer_id = v_trainer and student_id = v_uid and status = 'active') then 'approved'
                      when exists (select 1 from public.viva_pt_students where trainer_id = v_trainer and pending_student_id = v_uid) then 'pending'
                      else 'new' end;
    end if;
  end if;
  select jsonb_build_object('ok', true, 'kind', v_kind, 'state', v_state, 'trainer_name', p.display_name, 'photo_url', p.photo_url,
      'cref', p.cref, 'city', p.city, 'state_uf', p.state, 'trainer_active', public.viva_pt_has_plan(v_trainer))
    into v from public.viva_partner_profiles p where p.user_id = v_trainer and p.status = 'approved';
  return coalesce(v, jsonb_build_object('ok', false));
end $$;
revoke all on function public.viva_pt_invite_info(text) from public;
grant execute on function public.viva_pt_invite_info(text) to anon, authenticated;

-- 4) Aluno pede acesso (pelo link dele ou pelo link geral do personal). Devolve 'pending' ou 'approved'.
--    O app só chama depois que o aluno marca a autorização de compartilhamento (gravada em share_consent_at).
create or replace function public.viva_pt_accept_invite(p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_code text := upper(btrim(coalesce(p_code, ''))); v_link public.viva_pt_students%rowtype; v_trainer uuid;
  v_name text; v_email text; v_id uuid;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  select coalesce(nullif(btrim(raw_user_meta_data->>'full_name'), ''), split_part(email, '@', 1)), email into v_name, v_email from auth.users where id = v_uid;
  v_name := left(coalesce(v_name, 'Aluno'), 80); if char_length(v_name) < 2 then v_name := 'Aluno'; end if;

  select * into v_link from public.viva_pt_students where invite_code = v_code for update;
  if found then v_trainer := v_link.trainer_id; else select trainer_id into v_trainer from public.viva_pt_join_codes where code = v_code; end if;
  if v_trainer is null or not exists (select 1 from public.viva_partner_profiles where user_id = v_trainer and status = 'approved') then
    raise exception 'invalid_invite' using errcode = 'P0001';
  end if;
  if v_trainer = v_uid then raise exception 'own_invite' using errcode = 'P0001'; end if;
  -- Já autorizado por este personal: nada a pedir.
  if exists (select 1 from public.viva_pt_students where trainer_id = v_trainer and student_id = v_uid and status = 'active') then
    return jsonb_build_object('ok', true, 'status', 'approved');
  end if;
  if exists (select 1 from public.viva_pt_students where trainer_id = v_trainer and pending_student_id = v_uid) then
    return jsonb_build_object('ok', true, 'status', 'pending');
  end if;
  if not public.viva_pt_has_plan(v_trainer) then raise exception 'trainer_inactive' using errcode = 'P0001'; end if;

  if v_link.id is not null then
    if v_link.student_id is not null or v_link.pending_student_id is not null then raise exception 'invite_used' using errcode = 'P0001'; end if;
    if exists (select 1 from public.viva_pt_students where trainer_id = v_trainer and student_id = v_uid) then raise exception 'already_linked' using errcode = 'P0001'; end if;
    update public.viva_pt_students set pending_student_id = v_uid, requested_at = now(), request_name = v_name, request_email = v_email, share_consent_at = now(), updated_at = now() where id = v_link.id;
  else
    if exists (select 1 from public.viva_pt_students where trainer_id = v_trainer and student_id = v_uid) then raise exception 'already_linked' using errcode = 'P0001'; end if;
    insert into public.viva_pt_students(trainer_id, name, email, pending_student_id, requested_at, request_name, request_email, origin, share_consent_at)
    values (v_trainer, v_name, left(v_email, 120), v_uid, now(), v_name, v_email, 'link', now()) returning id into v_id;
  end if;
  insert into public.viva_onboarding (user_id, kind, status, started_at, updated_at)
  values (v_uid, 'finance', 'skipped', now(), now())
  on conflict (user_id, kind) do nothing;
  -- O link do personal também é indicação: se o aluno (conta nova) assinar o Pro, o personal ganha os R$ 10.
  begin
    perform public.viva_claim_referral(c.code) from public.viva_referral_codes c where c.user_id = v_trainer;
  exception when others then null; -- indicação é bônus: nunca impede o pedido de acesso
  end;
  return jsonb_build_object('ok', true, 'status', 'pending');
end $$;
revoke all on function public.viva_pt_accept_invite(text) from public, anon;
grant execute on function public.viva_pt_accept_invite(text) to authenticated;

-- 5) Personal autoriza ou recusa o pedido.
create or replace function public.viva_pt_decide_request(p_link uuid, p_approve boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v public.viva_pt_students%rowtype;
begin
  if v_uid is null or not public.viva_is_trainer() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into v from public.viva_pt_students where id = p_link and trainer_id = v_uid for update;
  if not found or v.pending_student_id is null then raise exception 'not_found' using errcode = 'P0001'; end if;
  if p_approve then
    if exists (select 1 from public.viva_pt_students where trainer_id = v_uid and student_id = v.pending_student_id and id <> v.id) then
      raise exception 'already_linked' using errcode = 'P0001';
    end if;
    update public.viva_pt_students set student_id = v.pending_student_id, pending_student_id = null, linked_at = now(), status = 'active', updated_at = now() where id = v.id;
    return jsonb_build_object('ok', true, 'status', 'approved');
  end if;
  if v.origin = 'link' and v.student_id is null then
    delete from public.viva_pt_students where id = v.id; -- pedido pelo link geral recusado: some da lista
  else
    update public.viva_pt_students set pending_student_id = null, requested_at = null, updated_at = now() where id = v.id;
  end if;
  return jsonb_build_object('ok', true, 'status', 'denied');
end $$;
revoke all on function public.viva_pt_decide_request(uuid, boolean) from public, anon;
grant execute on function public.viva_pt_decide_request(uuid, boolean) to authenticated;

-- 6) Aluno: pedidos aguardando o personal autorizar.
create or replace function public.viva_pt_my_requests()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('trainer_name', p.display_name, 'photo_url', p.photo_url, 'whatsapp', p.whatsapp, 'requested_at', s.requested_at) order by s.requested_at), '[]'::jsonb)
    from public.viva_pt_students s join public.viva_partner_profiles p on p.user_id = s.trainer_id
    where s.pending_student_id = auth.uid();
$$;
revoke all on function public.viva_pt_my_requests() from public, anon;
grant execute on function public.viva_pt_my_requests() to authenticated;

-- 7) O personal não consegue ligar uma conta "na mão": vínculo e pedido só pelas funções acima.
revoke insert, update on public.viva_pt_students from authenticated;
grant insert (trainer_id, name, whatsapp, email, goal, level, monthly_fee_cents, due_day, notes, status, updated_at) on public.viva_pt_students to authenticated;
grant update (name, whatsapp, email, goal, level, monthly_fee_cents, due_day, notes, status, updated_at) on public.viva_pt_students to authenticated;

-- 8) Radar de Personais: quem tem o Painel ativo mostra o botão "Treinar com o personal pela VIVA" (link geral dele).
create or replace function public.viva_partner_radar(p_lat double precision, p_lon double precision, p_radius_km integer default 10, p_mode text default null, p_limit integer default 30)
returns jsonb language sql stable security definer set search_path = '' as $$
  with base as (
    select p.*,
      case when p.service_lat is null or p_lat is null then null else
        6371 * 2 * asin(sqrt(power(sin(radians(p.service_lat - p_lat) / 2), 2) + cos(radians(p_lat)) * cos(radians(p.service_lat)) * power(sin(radians(p.service_lon - p_lon) / 2), 2)))
      end as km
    from public.viva_partner_profiles p
    where p.status = 'approved' and (p_mode is null or p_mode = any(p.modes))
  ), hits as (
    select *, (km is not null and km <= greatest(1, least(coalesce(p_radius_km, 10), 100))) as in_radius,
      ('domicilio' = any(modes) and km is not null and km <= coalesce(home_radius_km, 0)) as comes_to_you
    from base
  )
  select coalesce(jsonb_agg(row_to_json(x)), '[]'::jsonb) from (
    select display_name, cref, city, state, instagram, whatsapp, photo_url, bio, reviewer, approved_at as credentialed_at, gym_name, neighborhood, modes, home_radius_km,
      case when km is null then null else round(km::numeric, 1) end as distance_km, comes_to_you,
      (not in_radius and not comes_to_you) as online_only,
      case when public.viva_pt_has_plan(user_id) then (select j.code from public.viva_pt_join_codes j where j.trainer_id = hits.user_id) end as join_code
    from hits
    where in_radius or comes_to_you or ('online' = any(modes) and (p_mode is null or p_mode = 'online'))
    order by (in_radius or comes_to_you) desc, km nulls last, random()
    limit greatest(1, least(coalesce(p_limit, 30), 60))
  ) x;
$$;
revoke all on function public.viva_partner_radar(double precision, double precision, integer, text, integer) from public, anon;
grant execute on function public.viva_partner_radar(double precision, double precision, integer, text, integer) to authenticated;
