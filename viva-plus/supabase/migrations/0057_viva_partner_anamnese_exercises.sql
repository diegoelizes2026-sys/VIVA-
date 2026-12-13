-- Área do Personal: anamnese enviada ao aluno por link e biblioteca de exercícios do personal.

-- 1) Anamnese. Dados de saúde (sensíveis, LGPD): só o personal dono vê; o aluno responde pelo link com consentimento.
create table if not exists public.viva_partner_anamneses (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references auth.users(id) on delete cascade,
  token text not null unique check (token ~ '^[a-f0-9]{32}$'),
  student_name text not null check (char_length(student_name) between 2 and 80),
  student_whatsapp text check (student_whatsapp is null or student_whatsapp ~ '^\d{10,13}$'),
  extra_questions text[] not null default '{}' check (cardinality(extra_questions) <= 5),
  status text not null default 'sent' check (status in ('sent','answered')),
  answers jsonb check (answers is null or octet_length(answers::text) <= 30000),
  consent_at timestamptz,
  created_at timestamptz not null default now(),
  answered_at timestamptz
);
create index if not exists viva_partner_anamneses_partner on public.viva_partner_anamneses(partner_id, created_at desc);
alter table public.viva_partner_anamneses enable row level security;
drop policy if exists viva_partner_anamneses_own on public.viva_partner_anamneses;
create policy viva_partner_anamneses_own on public.viva_partner_anamneses for select to authenticated using ((select auth.uid()) = partner_id);
revoke all on public.viva_partner_anamneses from anon, authenticated;
grant select on public.viva_partner_anamneses to authenticated;

-- Personal aprovado cria o link (até 40 por dia).
create or replace function public.viva_anamnese_create(p_student_name text, p_whatsapp text, p_extra text[])
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_token text := replace(gen_random_uuid()::text, '-', '');
  v_wa text := nullif(regexp_replace(coalesce(p_whatsapp, ''), '\D', '', 'g'), ''); v_extra text[]; v_id uuid;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  if not exists (select 1 from public.viva_partner_profiles where user_id = v_uid and status = 'approved') then raise exception 'not_approved' using errcode = 'P0001'; end if;
  if (select count(*) from public.viva_partner_anamneses where partner_id = v_uid and created_at > now() - interval '1 day') >= 40 then raise exception 'daily_limit' using errcode = 'P0001'; end if;
  if v_wa is not null and char_length(v_wa) in (10, 11) then v_wa := '55' || v_wa; end if;
  if v_wa is not null and v_wa !~ '^\d{10,13}$' then v_wa := null; end if;
  select coalesce(array_agg(left(btrim(q), 200) order by ord), '{}') into v_extra
    from unnest(coalesce(p_extra, '{}')) with ordinality as t(q, ord) where btrim(coalesce(q, '')) <> '';
  if cardinality(v_extra) > 5 then v_extra := v_extra[1:5]; end if;
  insert into public.viva_partner_anamneses(partner_id, token, student_name, student_whatsapp, extra_questions)
  values (v_uid, v_token, btrim(p_student_name), v_wa, v_extra) returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id, 'token', v_token);
end $$;
revoke all on function public.viva_anamnese_create(text, text, text[]) from public, anon;
grant execute on function public.viva_anamnese_create(text, text, text[]) to authenticated;

create or replace function public.viva_anamnese_delete(p_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  delete from public.viva_partner_anamneses where id = p_id and partner_id = auth.uid();
  return jsonb_build_object('ok', found);
end $$;
revoke all on function public.viva_anamnese_delete(uuid) from public, anon;
grant execute on function public.viva_anamnese_delete(uuid) to authenticated;

-- Link público: o aluno vê o nome do personal e as perguntas (nunca as respostas).
create or replace function public.viva_anamnese_public(p_token text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('student_name', a.student_name, 'extra_questions', to_jsonb(a.extra_questions), 'status', a.status,
    'partner_name', p.display_name, 'partner_cref', p.cref, 'partner_photo', p.photo_url)
  from public.viva_partner_anamneses a join public.viva_partner_profiles p on p.user_id = a.partner_id
  where a.token = lower(btrim(coalesce(p_token, ''))) and p.status = 'approved';
$$;
revoke all on function public.viva_anamnese_public(text) from public;
grant execute on function public.viva_anamnese_public(text) to anon, authenticated;

-- O aluno responde uma única vez, com consentimento (as respostas já chegam validadas pela API).
create or replace function public.viva_anamnese_submit(p_token text, p_answers jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if p_answers is null or jsonb_typeof(p_answers) <> 'object' or octet_length(p_answers::text) > 30000 then raise exception 'invalid_answers' using errcode = 'P0001'; end if;
  update public.viva_partner_anamneses set answers = p_answers, status = 'answered', consent_at = now(), answered_at = now()
  where token = lower(btrim(coalesce(p_token, ''))) and status = 'sent';
  if not found then raise exception 'not_open' using errcode = 'P0001'; end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.viva_anamnese_submit(text, jsonb) from public;
grant execute on function public.viva_anamnese_submit(text, jsonb) to anon, authenticated;

-- 2) Biblioteca: exercícios próprios do personal (os prontos ficam no app).
create table if not exists public.viva_partner_exercises (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 80),
  muscle_group text not null check (muscle_group in ('Peito','Costas','Pernas','Glúteos','Ombros','Bíceps','Tríceps','Core','Cardio','Mobilidade')),
  equipment text not null check (equipment in ('Peso do corpo','Halteres','Barra','Máquina','Polia','Elástico','Kettlebell','Outro')),
  instructions text check (instructions is null or char_length(instructions) <= 800),
  video_url text check (video_url is null or (video_url ~ '^https://' and char_length(video_url) <= 300)),
  created_at timestamptz not null default now()
);
create index if not exists viva_partner_exercises_partner on public.viva_partner_exercises(partner_id, created_at desc);
alter table public.viva_partner_exercises enable row level security;
drop policy if exists viva_partner_exercises_select on public.viva_partner_exercises;
drop policy if exists viva_partner_exercises_insert on public.viva_partner_exercises;
drop policy if exists viva_partner_exercises_delete on public.viva_partner_exercises;
create policy viva_partner_exercises_select on public.viva_partner_exercises for select to authenticated using ((select auth.uid()) = partner_id);
create policy viva_partner_exercises_insert on public.viva_partner_exercises for insert to authenticated
  with check ((select auth.uid()) = partner_id and exists (select 1 from public.viva_partner_profiles p where p.user_id = (select auth.uid()))
    and (select count(*) from public.viva_partner_exercises e where e.partner_id = (select auth.uid())) < 300);
create policy viva_partner_exercises_delete on public.viva_partner_exercises for delete to authenticated using ((select auth.uid()) = partner_id);
revoke all on public.viva_partner_exercises from anon, authenticated;
grant select, insert, delete on public.viva_partner_exercises to authenticated;
