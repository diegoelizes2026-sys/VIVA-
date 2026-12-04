-- Etapa 4 — Área do aluno: o aluno vê as próprias mensalidades e o próprio perfil, e conversa com o personal.
-- Cada aluno só enxerga o que é dele (viva_pt_is_my_link); as anotações particulares do personal nunca saem.

-- 1) Mensalidades: o aluno passa a ver as dele (só leitura).
drop policy if exists viva_pt_payments_student on public.viva_pt_payments;
create policy viva_pt_payments_student on public.viva_pt_payments for select to authenticated
  using (public.viva_pt_is_my_link(student_link_id));

-- 2) Perfil do aluno (sem anotações nem restrições escritas pelo personal).
create or replace function public.viva_pt_my_profile(p_link uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', s.name, 'goal', s.goal, 'level', s.level, 'weekly_days', s.weekly_days, 'birth_date', s.birth_date,
    'height_cm', s.height_cm, 'start_on', s.start_on, 'created_at', s.created_at, 'linked_at', s.linked_at,
    'experimental_until', s.experimental_until, 'monthly_fee_cents', s.monthly_fee_cents, 'due_day', s.due_day)
  from public.viva_pt_students s where s.id = p_link and s.student_id = auth.uid() and s.status = 'active';
$$;
revoke all on function public.viva_pt_my_profile(uuid) from public, anon;
grant execute on function public.viva_pt_my_profile(uuid) to authenticated;

-- 3) Mensagens entre aluno e personal.
create table if not exists public.viva_pt_messages (
  id uuid primary key default gen_random_uuid(),
  student_link_id uuid not null references public.viva_pt_students(id) on delete cascade,
  trainer_id uuid not null references auth.users(id) on delete cascade,
  sender text not null check (sender in ('trainer','student')),
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists viva_pt_messages_link on public.viva_pt_messages(student_link_id, created_at desc);
create index if not exists viva_pt_messages_unread on public.viva_pt_messages(trainer_id, sender) where read_at is null;
alter table public.viva_pt_messages enable row level security;

-- Quem manda é conferido pelo banco: o personal só escreve como personal nos alunos dele; o aluno só como aluno no vínculo dele.
create or replace function public.viva_pt_messages_before()
returns trigger language plpgsql security definer set search_path = '' as $$
declare s public.viva_pt_students%rowtype;
begin
  select * into s from public.viva_pt_students where id = new.student_link_id;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  new.trainer_id := s.trainer_id; new.read_at := null; new.created_at := now(); new.body := btrim(new.body);
  if new.sender = 'trainer' and s.trainer_id is distinct from auth.uid() then raise exception 'forbidden' using errcode = '42501'; end if;
  if new.sender = 'student' and (s.student_id is distinct from auth.uid() or s.status <> 'active') then raise exception 'forbidden' using errcode = '42501'; end if;
  return new;
end $$;
drop trigger if exists viva_pt_messages_before on public.viva_pt_messages;
create trigger viva_pt_messages_before before insert on public.viva_pt_messages for each row execute function public.viva_pt_messages_before();

drop policy if exists viva_pt_messages_trainer on public.viva_pt_messages;
create policy viva_pt_messages_trainer on public.viva_pt_messages for select to authenticated using (public.viva_pt_owns_link(student_link_id));
drop policy if exists viva_pt_messages_student on public.viva_pt_messages;
create policy viva_pt_messages_student on public.viva_pt_messages for select to authenticated using (public.viva_pt_is_my_link(student_link_id));
drop policy if exists viva_pt_messages_insert on public.viva_pt_messages;
create policy viva_pt_messages_insert on public.viva_pt_messages for insert to authenticated
  with check ((sender = 'trainer' and public.viva_pt_owns_link(student_link_id)) or (sender = 'student' and public.viva_pt_is_my_link(student_link_id)));
revoke all on public.viva_pt_messages from anon, authenticated;
grant select on public.viva_pt_messages to authenticated;
grant insert (student_link_id, sender, body) on public.viva_pt_messages to authenticated;

-- Aviso no celular para quem recebe.
create or replace function public.viva_pt_messages_notify()
returns trigger language plpgsql security definer set search_path = '' as $$
declare s public.viva_pt_students%rowtype; v_trainer text;
begin
  select * into s from public.viva_pt_students where id = new.student_link_id;
  if new.sender = 'student' then
    perform public.viva_pt_push(s.trainer_id, 'pt:msg:' || new.id, 'Mensagem de ' || split_part(s.name, ' ', 1), left(new.body, 140), '/personal/aluno/' || s.id || '?aba=mensagens');
  elsif s.student_id is not null then
    select display_name into v_trainer from public.viva_partner_profiles where user_id = s.trainer_id;
    perform public.viva_pt_push(s.student_id, 'pt:msg:' || new.id, 'Mensagem de ' || coalesce(split_part(v_trainer, ' ', 1), 'seu personal'), left(new.body, 140), '/meu-personal?aba=personal');
  end if;
  return new;
exception when others then return new; -- aviso nunca impede a mensagem
end $$;
drop trigger if exists viva_pt_messages_notify on public.viva_pt_messages;
create trigger viva_pt_messages_notify after insert on public.viva_pt_messages for each row execute function public.viva_pt_messages_notify();

-- Marcar como lidas as mensagens recebidas (personal lê as do aluno; aluno lê as do personal).
create or replace function public.viva_pt_mark_read(p_link uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if public.viva_pt_owns_link(p_link) then
    update public.viva_pt_messages set read_at = now() where student_link_id = p_link and sender = 'student' and read_at is null;
  elsif public.viva_pt_is_my_link(p_link) then
    update public.viva_pt_messages set read_at = now() where student_link_id = p_link and sender = 'trainer' and read_at is null;
  end if;
end $$;
revoke all on function public.viva_pt_mark_read(uuid) from public, anon;
grant execute on function public.viva_pt_mark_read(uuid) to authenticated;

-- Não lidas: para o personal, por aluno; para o aluno, por vínculo.
create or replace function public.viva_pt_unread()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('link_id', x.link, 'unread', x.n, 'name', x.name)), '[]'::jsonb) from (
    select m.student_link_id as link, count(*) as n, s.name from public.viva_pt_messages m join public.viva_pt_students s on s.id = m.student_link_id
    where m.read_at is null and ((m.sender = 'student' and s.trainer_id = auth.uid()) or (m.sender = 'trainer' and s.student_id = auth.uid() and s.status = 'active'))
    group by m.student_link_id, s.name) x;
$$;
revoke all on function public.viva_pt_unread() from public, anon;
grant execute on function public.viva_pt_unread() to authenticated;
