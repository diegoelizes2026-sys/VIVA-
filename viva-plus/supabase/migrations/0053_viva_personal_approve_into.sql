-- Pedido pelo link geral de alguém que o personal JÁ cadastrou: ao autorizar, o personal junta o pedido
-- com a ficha existente (sem acesso ainda), e o aluno passa a ver os treinos já montados nela.
create or replace function public.viva_pt_approve_into(p_request uuid, p_target uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); r public.viva_pt_students%rowtype; t public.viva_pt_students%rowtype;
begin
  if v_uid is null or not public.viva_is_trainer() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into r from public.viva_pt_students where id = p_request and trainer_id = v_uid for update;
  select * into t from public.viva_pt_students where id = p_target and trainer_id = v_uid for update;
  if r.id is null or t.id is null or r.id = t.id or r.pending_student_id is null or r.student_id is not null then raise exception 'not_found' using errcode = 'P0001'; end if;
  if t.student_id is not null or t.pending_student_id is not null then raise exception 'target_taken' using errcode = 'P0001'; end if;
  if exists (select 1 from public.viva_pt_students where trainer_id = v_uid and student_id = r.pending_student_id) then raise exception 'already_linked' using errcode = 'P0001'; end if;
  -- O pedido some e a ficha existente recebe o vínculo (o aviso "acesso liberado" sai pelo gatilho).
  delete from public.viva_pt_students where id = r.id;
  update public.viva_pt_students set student_id = r.pending_student_id, linked_at = now(), status = 'active',
    share_consent_at = r.share_consent_at, request_name = r.request_name, request_email = r.request_email,
    email = coalesce(t.email, left(r.request_email, 120)), updated_at = now()
  where id = t.id;
  return jsonb_build_object('ok', true, 'student_id', t.id);
end $$;
revoke all on function public.viva_pt_approve_into(uuid, uuid) from public, anon;
grant execute on function public.viva_pt_approve_into(uuid, uuid) to authenticated;
