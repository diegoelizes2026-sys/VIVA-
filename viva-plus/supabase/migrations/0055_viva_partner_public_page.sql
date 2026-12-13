-- Mini site do personal: www.vivamaiss.app.br/p/<slug> (foto, CREF, onde atende, contato e "Treinar comigo").
alter table public.viva_partner_profiles add column if not exists slug text;
alter table public.viva_partner_profiles drop constraint if exists viva_partner_profiles_slug_format;
alter table public.viva_partner_profiles add constraint viva_partner_profiles_slug_format check (slug is null or (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 3 and 40));
create unique index if not exists viva_partner_profiles_slug_key on public.viva_partner_profiles(slug);

-- "Isaque Batista" -> "isaque-batista" (sem acentos, só letras, números e hífen).
create or replace function public.viva_slugify(p text) returns text language sql immutable set search_path to '' as $$
  select trim(both '-' from regexp_replace(lower(translate(coalesce(p, ''),
    'ÁÀÂÃÄáàâãäÉÈÊËéèêëÍÌÎÏíìîïÓÒÔÕÖóòôõöÚÙÛÜúùûüÇçÑñ', 'AAAAAaaaaaEEEEeeeeIIIIiiiiOOOOOoooooUUUUuuuuCcNn')), '[^a-z0-9]+', '-', 'g'));
$$;

-- Primeiro endereço livre a partir do nome (isaque-batista, isaque-batista-2, ...).
create or replace function public.viva_partner_free_slug(p_name text, p_user uuid) returns text language plpgsql set search_path to '' as $$
declare base text := left(public.viva_slugify(p_name), 34); s text; n int := 1;
begin
  if char_length(base) < 3 then base := 'personal'; end if;
  s := base;
  while exists (select 1 from public.viva_partner_profiles where slug = s and user_id <> p_user) or s in ('admin','api','personal','parceiros','academias','viva','vivamais','login','cadastro') loop
    n := n + 1; s := base || '-' || n;
  end loop;
  return s;
end $$;

create or replace function public.viva_partner_slug_default() returns trigger language plpgsql set search_path to '' as $$
begin
  if new.slug is null and coalesce(new.display_name, '') <> '' then new.slug := public.viva_partner_free_slug(new.display_name, new.user_id); end if;
  return new;
end $$;
drop trigger if exists viva_partner_slug_default on public.viva_partner_profiles;
create trigger viva_partner_slug_default before insert or update of display_name, slug on public.viva_partner_profiles
  for each row execute function public.viva_partner_slug_default();
update public.viva_partner_profiles set slug = public.viva_partner_free_slug(display_name, user_id) where slug is null;

-- Página pública: só personal aprovado e só os dados de divulgação.
create or replace function public.viva_partner_public(p_slug text) returns jsonb language sql stable security definer set search_path to '' as $$
  select to_jsonb(x) from (
    select p.slug, p.display_name, p.cref, p.city, p.state, p.instagram, p.whatsapp, p.photo_url, p.bio, p.approved_at as credentialed_at,
      p.gym_name, p.neighborhood, p.modes, p.home_radius_km,
      case when public.viva_pt_has_plan(p.user_id) then (select j.code from public.viva_pt_join_codes j where j.trainer_id = p.user_id) end as join_code
    from public.viva_partner_profiles p
    where p.slug = lower(p_slug) and p.status = 'approved'
  ) x;
$$;
revoke all on function public.viva_partner_public(text) from public;
grant execute on function public.viva_partner_public(text) to anon, authenticated;

-- O personal vê e troca o próprio endereço.
create or replace function public.viva_partner_my_page() returns jsonb language sql stable security definer set search_path to '' as $$
  select jsonb_build_object('slug', slug, 'status', status, 'photo_url', photo_url, 'bio', bio, 'display_name', display_name)
  from public.viva_partner_profiles where user_id = auth.uid();
$$;
create or replace function public.viva_partner_set_slug(p_slug text) returns jsonb language plpgsql security definer set search_path to '' as $$
declare s text := left(public.viva_slugify(p_slug), 40);
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if char_length(s) < 3 then return jsonb_build_object('ok', false, 'error', 'too_short'); end if;
  if s in ('admin','api','personal','parceiros','academias','viva','vivamais','login','cadastro') or exists (select 1 from public.viva_partner_profiles where slug = s and user_id <> auth.uid()) then
    return jsonb_build_object('ok', false, 'error', 'taken');
  end if;
  update public.viva_partner_profiles set slug = s, updated_at = now() where user_id = auth.uid();
  return jsonb_build_object('ok', true, 'slug', s);
end $$;
revoke all on function public.viva_partner_my_page(), public.viva_partner_set_slug(text) from public;
grant execute on function public.viva_partner_my_page(), public.viva_partner_set_slug(text) to authenticated;
revoke all on function public.viva_partner_free_slug(text, uuid), public.viva_partner_slug_default() from public, anon, authenticated;

-- "Sobre mim" do mini site: até 600 caracteres (antes 160).
alter table public.viva_partner_profiles drop constraint if exists viva_partner_profiles_bio_check;
alter table public.viva_partner_profiles add constraint viva_partner_profiles_bio_check check (bio is null or char_length(bio) <= 600);

-- Radar e lista por cidade devolvem o endereço da página (botão "Ver perfil completo").
create or replace function public.viva_partner_directory(p_city text default null, p_state text default null, p_limit integer default 6)
 returns jsonb language sql stable security definer set search_path to '' as $function$
  select coalesce(jsonb_agg(row_to_json(x)), '[]'::jsonb) from (
    select p.slug, p.display_name, p.cref, p.city, p.state, p.instagram, p.whatsapp, p.photo_url, p.bio, p.reviewer,
      (lower(p.city) = lower(coalesce(p_city, '')) and p.state = upper(coalesce(p_state, ''))) as same_city,
      (p.state = upper(coalesce(p_state, ''))) as same_state
    from public.viva_partner_profiles p
    where p.status = 'approved'
    order by (lower(p.city) = lower(coalesce(p_city, '')) and p.state = upper(coalesce(p_state, ''))) desc,
             (p.state = upper(coalesce(p_state, ''))) desc, random()
    limit greatest(1, least(coalesce(p_limit, 6), 20))
  ) x;
$function$;

create or replace function public.viva_partner_radar(p_lat double precision, p_lon double precision, p_radius_km integer default 10, p_mode text default null, p_limit integer default 30)
 returns jsonb language sql stable security definer set search_path to '' as $function$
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
    select slug, display_name, cref, city, state, instagram, whatsapp, photo_url, bio, reviewer, approved_at as credentialed_at, gym_name, neighborhood, modes, home_radius_km,
      case when km is null then null else round(km::numeric, 1) end as distance_km, comes_to_you,
      (not in_radius and not comes_to_you) as online_only,
      case when public.viva_pt_has_plan(user_id) then (select j.code from public.viva_pt_join_codes j where j.trainer_id = hits.user_id) end as join_code
    from hits
    where in_radius or comes_to_you or ('online' = any(modes) and (p_mode is null or p_mode = 'online'))
    order by (in_radius or comes_to_you) desc, km nulls last, random()
    limit greatest(1, least(coalesce(p_limit, 30), 60))
  ) x;
$function$;
