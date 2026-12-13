-- CREF opcional (por enquanto, para testes do Painel do Personal). Para voltar a exigir:
--   1) no app, marcar o campo CREF como obrigatório (partner-apply.tsx e api/partners/apply);
--   2) aqui no banco: alter table public.viva_partner_profiles alter column cref set not null; (depois de preencher os vazios).
alter table public.viva_partner_profiles alter column cref drop not null;
-- O limite de 4 a 30 caracteres continua valendo quando o CREF é informado (a regra existente aceita vazio = null).

create or replace function public.viva_partner_apply(p_display_name text, p_cref text, p_city text, p_state text, p_instagram text, p_whatsapp text, p_bio text, p_desired_code text, p_photo_url text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_old public.viva_partner_profiles%rowtype; v_status text := 'pending';
  v_ig text := nullif(regexp_replace(btrim(coalesce(p_instagram,'')), '^@', ''), '');
  v_wa text := nullif(regexp_replace(coalesce(p_whatsapp,''), '\D', '', 'g'), '');
  v_code text := nullif(upper(btrim(coalesce(p_desired_code,''))), '');
  v_cref text := nullif(upper(btrim(coalesce(p_cref,''))), '');
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  if v_wa is not null and char_length(v_wa) in (10, 11) then v_wa := '55' || v_wa; end if;
  select * into v_old from public.viva_partner_profiles where user_id = v_uid;
  -- Já aprovado e não mudou CREF/cidade/UF: continua aprovado.
  if found and v_old.status = 'approved' and v_cref is not distinct from v_old.cref and lower(btrim(p_city)) = lower(v_old.city) and upper(btrim(p_state)) = v_old.state then
    v_status := 'approved';
  end if;
  insert into public.viva_partner_profiles(user_id, display_name, cref, city, state, instagram, whatsapp, bio, desired_code, photo_url, status, consent_at, updated_at)
  values (v_uid, btrim(p_display_name), v_cref, btrim(p_city), upper(btrim(p_state)), v_ig, v_wa, nullif(btrim(coalesce(p_bio,'')), ''), v_code, nullif(btrim(coalesce(p_photo_url,'')), ''), v_status, now(), now())
  on conflict (user_id) do update set display_name = excluded.display_name, cref = excluded.cref, city = excluded.city, state = excluded.state,
    instagram = excluded.instagram, whatsapp = excluded.whatsapp, bio = excluded.bio, desired_code = excluded.desired_code,
    photo_url = coalesce(excluded.photo_url, public.viva_partner_profiles.photo_url), status = excluded.status, consent_at = now(), updated_at = now();
  return jsonb_build_object('ok', true, 'status', v_status);
end $$;
revoke all on function public.viva_partner_apply(text,text,text,text,text,text,text,text,text) from public, anon;
grant execute on function public.viva_partner_apply(text,text,text,text,text,text,text,text,text) to authenticated;
