-- Painel do Personal: anamnese por link ligada ao aluno do painel e exercícios próprios no padrão da biblioteca do painel.

-- 1) Exercícios próprios: mesmos músculos e categorias da biblioteca do painel (tabela criada em 0057, ainda vazia).
alter table public.viva_partner_exercises drop constraint if exists viva_partner_exercises_muscle_group_check;
alter table public.viva_partner_exercises drop constraint if exists viva_partner_exercises_equipment_check;
alter table public.viva_partner_exercises drop constraint if exists viva_partner_exercises_category_check;
do $$ begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'viva_partner_exercises' and column_name = 'equipment') then
    alter table public.viva_partner_exercises rename column equipment to category;
  end if;
end $$;
alter table public.viva_partner_exercises add constraint viva_partner_exercises_muscle_group_check
  check (muscle_group in ('Peito','Costas','Ombros','Bíceps','Tríceps','Antebraço','Quadríceps','Posterior','Glúteos','Panturrilha','Adutores','Abdômen','Lombar','Corpo todo','Cardio'));
alter table public.viva_partner_exercises add constraint viva_partner_exercises_category_check
  check (category in ('Musculação','Aeróbico','Funcional','Alongamento','Em casa','Mobilidade','Elástico'));

-- 2) Anamnese pode ficar ligada a um aluno do painel (o nome e o WhatsApp vêm da ficha).
alter table public.viva_partner_anamneses add column if not exists student_link_id uuid references public.viva_pt_students(id) on delete set null;
create index if not exists viva_partner_anamneses_student on public.viva_partner_anamneses(student_link_id);

drop function if exists public.viva_anamnese_create(text, text, text[]);
create or replace function public.viva_anamnese_create(p_student_name text, p_whatsapp text, p_extra text[], p_student_link uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_token text := replace(gen_random_uuid()::text, '-', '');
  v_wa text := nullif(regexp_replace(coalesce(p_whatsapp, ''), '\D', '', 'g'), ''); v_extra text[]; v_id uuid;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  if not exists (select 1 from public.viva_partner_profiles where user_id = v_uid and status = 'approved') then raise exception 'not_approved' using errcode = 'P0001'; end if;
  if p_student_link is not null and not exists (select 1 from public.viva_pt_students where id = p_student_link and trainer_id = v_uid) then raise exception 'not_your_student' using errcode = 'P0001'; end if;
  if (select count(*) from public.viva_partner_anamneses where partner_id = v_uid and created_at > now() - interval '1 day') >= 40 then raise exception 'daily_limit' using errcode = 'P0001'; end if;
  if v_wa is not null and char_length(v_wa) in (10, 11) then v_wa := '55' || v_wa; end if;
  if v_wa is not null and v_wa !~ '^\d{10,13}$' then v_wa := null; end if;
  select coalesce(array_agg(left(btrim(q), 200) order by ord), '{}') into v_extra
    from unnest(coalesce(p_extra, '{}')) with ordinality as t(q, ord) where btrim(coalesce(q, '')) <> '';
  if cardinality(v_extra) > 5 then v_extra := v_extra[1:5]; end if;
  insert into public.viva_partner_anamneses(partner_id, token, student_name, student_whatsapp, extra_questions, student_link_id)
  values (v_uid, v_token, btrim(p_student_name), v_wa, v_extra, p_student_link) returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id, 'token', v_token);
end $$;
revoke all on function public.viva_anamnese_create(text, text, text[], uuid) from public, anon;
grant execute on function public.viva_anamnese_create(text, text, text[], uuid) to authenticated;
