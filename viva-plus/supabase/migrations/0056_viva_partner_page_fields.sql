-- Área do Personal: página de divulgação editável, troca/remoção de foto sem nova análise e página pública /personal/CODIGO.

-- 1) Campos da página de divulgação (o personal edita; não muda o status do cadastro).
alter table public.viva_partner_profiles add column if not exists page_headline text check (page_headline is null or char_length(page_headline) <= 90);
alter table public.viva_partner_profiles add column if not exists page_about text check (page_about is null or char_length(page_about) <= 600);
alter table public.viva_partner_profiles add column if not exists page_specialties text[] not null default '{}' check (cardinality(page_specialties) <= 6);
alter table public.viva_partner_profiles add column if not exists page_modes text[] not null default '{}' check (page_modes <@ array['online','presencial','domicilio']::text[]);
alter table public.viva_partner_profiles add column if not exists page_published boolean not null default true;
alter table public.viva_partner_profiles add column if not exists page_views integer not null default 0;

-- 2) O personal salva a própria página.
create or replace function public.viva_partner_update_page(p_headline text, p_about text, p_specialties text[], p_modes text[], p_published boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_specs text[]; v_modes text[];
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  if not exists (select 1 from public.viva_partner_profiles where user_id = v_uid) then raise exception 'not_partner' using errcode = 'P0001'; end if;
  select coalesce(array_agg(s order by ord), '{}') into v_specs from (
    select distinct on (lower(btrim(x))) left(btrim(x), 30) as s, ord
    from unnest(coalesce(p_specialties, '{}')) with ordinality as t(x, ord)
    where btrim(coalesce(x, '')) <> '' order by lower(btrim(x)), ord) q;
  if cardinality(v_specs) > 6 then v_specs := v_specs[1:6]; end if;
  select coalesce(array_agg(distinct m), '{}') into v_modes from unnest(coalesce(p_modes, '{}')) m where m in ('online','presencial','domicilio');
  update public.viva_partner_profiles set
    page_headline = nullif(left(btrim(coalesce(p_headline, '')), 90), ''),
    page_about = nullif(left(btrim(coalesce(p_about, '')), 600), ''),
    page_specialties = v_specs, page_modes = v_modes,
    page_published = coalesce(p_published, true), updated_at = now()
  where user_id = v_uid;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.viva_partner_update_page(text, text, text[], text[], boolean) from public, anon;
grant execute on function public.viva_partner_update_page(text, text, text[], text[], boolean) to authenticated;

-- 3) Trocar ou remover a foto sem reenviar o cadastro (a foto não passa por nova análise).
create or replace function public.viva_partner_set_photo(p_photo_url text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  update public.viva_partner_profiles set photo_url = nullif(left(btrim(coalesce(p_photo_url, '')), 500), ''), updated_at = now() where user_id = v_uid;
  if not found then raise exception 'not_partner' using errcode = 'P0001'; end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.viva_partner_set_photo(text) from public, anon;
grant execute on function public.viva_partner_set_photo(text) to authenticated;

-- 4) Página pública: só parceiro aprovado e com a página publicada. Conta a visita.
create or replace function public.viva_partner_public_page(p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_uid uuid; r jsonb;
begin
  select c.user_id into v_uid from public.viva_referral_codes c where c.code = upper(btrim(coalesce(p_code, '')));
  if v_uid is null then return null; end if;
  select jsonb_build_object('display_name', p.display_name, 'cref', p.cref, 'city', p.city, 'state', p.state, 'instagram', p.instagram,
    'whatsapp', p.whatsapp, 'photo_url', p.photo_url, 'bio', p.bio, 'reviewer', p.reviewer, 'headline', p.page_headline,
    'about', p.page_about, 'specialties', to_jsonb(p.page_specialties), 'modes', to_jsonb(p.page_modes), 'code', upper(btrim(p_code)))
    into r from public.viva_partner_profiles p where p.user_id = v_uid and p.status = 'approved' and p.page_published;
  return r;
end $$;
revoke all on function public.viva_partner_public_page(text) from public;
grant execute on function public.viva_partner_public_page(text) to anon, authenticated;

create or replace function public.viva_partner_page_view(p_code text)
returns void language sql security definer set search_path = '' as $$
  update public.viva_partner_profiles p set page_views = p.page_views + 1
  from public.viva_referral_codes c
  where c.code = upper(btrim(coalesce(p_code, ''))) and c.user_id = p.user_id and p.status = 'approved' and p.page_published;
$$;
revoke all on function public.viva_partner_page_view(text) from public;
grant execute on function public.viva_partner_page_view(text) to anon, authenticated;
