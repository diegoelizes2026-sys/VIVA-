-- Página pública do personal (/p/<slug>), versão premium:
--   1) "Resultados de Alunos": antes e depois cadastrados pelo personal, com autorização do aluno, publicados e ordenados por ele.
--   2) Indicadores reais: anos de experiência (o personal informa) e alunos atendidos (contados no painel, sem a aluna de exemplo).
--   3) Novo jeito de atender: "Outros locais" (estúdio, condomínio, empresa...).

-- 1) Anos de experiência ------------------------------------------------------------------------
alter table public.viva_partner_profiles add column if not exists experience_years smallint;
alter table public.viva_partner_profiles drop constraint if exists viva_partner_profiles_experience_years_check;
alter table public.viva_partner_profiles add constraint viva_partner_profiles_experience_years_check check (experience_years is null or experience_years between 0 and 60);

create or replace function public.viva_partner_set_experience(p_years integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  if p_years is not null and (p_years < 0 or p_years > 60) then return jsonb_build_object('ok', false, 'error', 'invalid'); end if;
  update public.viva_partner_profiles set experience_years = p_years, updated_at = now() where user_id = auth.uid();
  if not found then raise exception 'not_partner' using errcode = 'P0001'; end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.viva_partner_set_experience(integer) from public, anon;
grant execute on function public.viva_partner_set_experience(integer) to authenticated;

create or replace function public.viva_partner_my_page() returns jsonb language sql stable security definer set search_path to '' as $$
  select jsonb_build_object('slug', slug, 'status', status, 'photo_url', photo_url, 'bio', bio, 'display_name', display_name, 'experience_years', experience_years)
  from public.viva_partner_profiles where user_id = auth.uid();
$$;
revoke all on function public.viva_partner_my_page() from public, anon;
grant execute on function public.viva_partner_my_page() to authenticated;

-- 2) "Outros locais" como forma de atendimento ----------------------------------------------------
alter table public.viva_partner_profiles drop constraint if exists viva_partner_profiles_modes_check;
alter table public.viva_partner_profiles add constraint viva_partner_profiles_modes_check check (
  cardinality(modes) between 1 and 5 and modes <@ array['academia','domicilio','online','ar_livre','outros']::text[]);

create or replace function public.viva_partner_set_location(p_gym_name text, p_neighborhood text, p_lat double precision, p_lon double precision,
  p_modes text[], p_home_radius_km integer, p_precise boolean default true)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_modes text[]; v_digits integer := case when coalesce(p_precise, true) then 4 else 2 end;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  if not exists (select 1 from public.viva_partner_profiles where user_id = v_uid) then raise exception 'not_partner' using errcode = 'P0001'; end if;
  select coalesce(array_agg(distinct m), array[]::text[]) into v_modes from unnest(coalesce(p_modes, array[]::text[])) m where m in ('academia','domicilio','online','ar_livre','outros');
  if cardinality(v_modes) = 0 then raise exception 'modes_required' using errcode = 'P0001'; end if;
  if (p_lat is null) <> (p_lon is null) then raise exception 'invalid_point' using errcode = 'P0001'; end if;
  if p_lat is null and v_modes <> array['online'] then raise exception 'point_required' using errcode = 'P0001'; end if;
  update public.viva_partner_profiles set
    gym_name = nullif(left(btrim(coalesce(p_gym_name, '')), 80), ''),
    neighborhood = nullif(left(btrim(coalesce(p_neighborhood, '')), 60), ''),
    service_lat = case when p_lat is null then null else round(p_lat::numeric, v_digits)::double precision end,
    service_lon = case when p_lon is null then null else round(p_lon::numeric, v_digits)::double precision end,
    modes = v_modes,
    home_radius_km = case when 'domicilio' = any(v_modes) then greatest(1, least(50, coalesce(p_home_radius_km, 5))) else null end,
    updated_at = now()
  where user_id = v_uid;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.viva_partner_set_location(text, text, double precision, double precision, text[], integer, boolean) from public, anon;
grant execute on function public.viva_partner_set_location(text, text, double precision, double precision, text[], integer, boolean) to authenticated;

-- 3) Resultados de alunos (antes e depois) ---------------------------------------------------------
create table if not exists public.viva_partner_results (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 2 and 60),
  description text check (description is null or char_length(description) <= 280),
  period text check (period is null or char_length(period) <= 30),
  before_path text not null check (char_length(before_path) <= 300 and split_part(before_path, '/', 1) = trainer_id::text),
  after_path text not null check (char_length(after_path) <= 300 and split_part(after_path, '/', 1) = trainer_id::text),
  -- O personal declara que tem a autorização do aluno para publicar as fotos (obrigatório).
  student_consent boolean not null check (student_consent),
  consent_at timestamptz not null default now(),
  published boolean not null default true,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists viva_partner_results_trainer on public.viva_partner_results(trainer_id, position, created_at);

-- No máximo 20 resultados por personal.
create or replace function public.viva_partner_results_limit() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.viva_partner_results where trainer_id = new.trainer_id) >= 20 then
    raise exception 'results_limit' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function public.viva_partner_results_limit() from public, anon, authenticated;
drop trigger if exists viva_partner_results_limit on public.viva_partner_results;
create trigger viva_partner_results_limit before insert on public.viva_partner_results for each row execute function public.viva_partner_results_limit();

alter table public.viva_partner_results enable row level security;
drop policy if exists viva_partner_results_own_select on public.viva_partner_results;
create policy viva_partner_results_own_select on public.viva_partner_results for select to authenticated
  using ((select auth.uid()) = trainer_id);
drop policy if exists viva_partner_results_own_insert on public.viva_partner_results;
create policy viva_partner_results_own_insert on public.viva_partner_results for insert to authenticated
  with check ((select auth.uid()) = trainer_id and exists (select 1 from public.viva_partner_profiles p where p.user_id = (select auth.uid()) and p.status = 'approved'));
drop policy if exists viva_partner_results_own_update on public.viva_partner_results;
create policy viva_partner_results_own_update on public.viva_partner_results for update to authenticated
  using ((select auth.uid()) = trainer_id) with check ((select auth.uid()) = trainer_id);
drop policy if exists viva_partner_results_own_delete on public.viva_partner_results;
create policy viva_partner_results_own_delete on public.viva_partner_results for delete to authenticated
  using ((select auth.uid()) = trainer_id);
revoke all on public.viva_partner_results from anon, authenticated;
grant select, delete on public.viva_partner_results to authenticated;
grant insert (title, description, period, before_path, after_path, student_consent, published, position) on public.viva_partner_results to authenticated;
grant update (title, description, period, before_path, after_path, student_consent, consent_at, published, position, updated_at) on public.viva_partner_results to authenticated;

-- Fotos em bucket privado: só o dono mexe; o público só vê as fotos de resultados publicados de personal aprovado.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('viva-partner-results', 'viva-partner-results', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = false, file_size_limit = 5242880, allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.viva_partner_result_is_public(p_name text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.viva_partner_results r join public.viva_partner_profiles p on p.user_id = r.trainer_id
    where (r.before_path = p_name or r.after_path = p_name) and r.published and r.student_consent and p.status = 'approved');
$$;
revoke all on function public.viva_partner_result_is_public(text) from public;
grant execute on function public.viva_partner_result_is_public(text) to anon, authenticated;

drop policy if exists viva_partner_results_upload on storage.objects;
create policy viva_partner_results_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'viva-partner-results' and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (select 1 from public.viva_partner_profiles p where p.user_id = (select auth.uid()) and p.status = 'approved'));
drop policy if exists viva_partner_results_read on storage.objects;
create policy viva_partner_results_read on storage.objects for select to anon, authenticated
  using (bucket_id = 'viva-partner-results' and (
    (storage.foldername(name))[1] = (select auth.uid())::text or public.viva_partner_result_is_public(name)));
drop policy if exists viva_partner_results_remove on storage.objects;
create policy viva_partner_results_remove on storage.objects for delete to authenticated
  using (bucket_id = 'viva-partner-results' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Resultados publicados para a página pública (só caminhos; a página gera links temporários).
create or replace function public.viva_partner_public_results(p_slug text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'title', r.title, 'description', r.description, 'period', r.period,
      'before_path', r.before_path, 'after_path', r.after_path) order by r.position, r.created_at), '[]'::jsonb)
  from public.viva_partner_results r join public.viva_partner_profiles p on p.user_id = r.trainer_id
  where p.slug = lower(left(p_slug, 40)) and p.status = 'approved' and r.published and r.student_consent;
$$;
revoke all on function public.viva_partner_public_results(text) from public;
grant execute on function public.viva_partner_public_results(text) to anon, authenticated;

-- 4) Página pública com os indicadores reais ------------------------------------------------------
create or replace function public.viva_partner_public(p_slug text) returns jsonb language sql stable security definer set search_path to '' as $$
  select to_jsonb(x) from (
    select p.slug, p.display_name, p.cref, p.city, p.state, p.instagram, p.whatsapp, p.photo_url, p.bio, p.approved_at as credentialed_at,
      p.gym_name, p.neighborhood, p.modes, p.home_radius_km, p.experience_years,
      (select count(*)::int from public.viva_pt_students s where s.trainer_id = p.user_id and not s.is_demo) as students_count,
      case when public.viva_pt_has_plan(p.user_id) then (select j.code from public.viva_pt_join_codes j where j.trainer_id = p.user_id) end as join_code
    from public.viva_partner_profiles p
    where p.slug = lower(p_slug) and p.status = 'approved'
  ) x;
$$;
revoke all on function public.viva_partner_public(text) from public;
grant execute on function public.viva_partner_public(text) to anon, authenticated;
