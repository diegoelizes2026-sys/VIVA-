-- Ficha do aluno (cadastro profissional pelo personal): dados pessoais, rotina de treino e anamnese.
alter table public.viva_pt_students
  add column if not exists sex text check (sex is null or sex in ('feminino','masculino','outro')),
  add column if not exists birth_date date check (birth_date is null or (birth_date > date '1900-01-01' and birth_date <= current_date)),
  add column if not exists height_cm smallint check (height_cm is null or height_cm between 80 and 250),
  add column if not exists weekly_days smallint check (weekly_days is null or weekly_days between 1 and 7),
  add column if not exists health_notes text check (health_notes is null or char_length(health_notes) <= 2000),
  add column if not exists start_on date;

-- O personal grava essas colunas (a regra por linha continua valendo: só nos próprios alunos).
grant insert (sex, birth_date, height_cm, weekly_days, health_notes, start_on), update (sex, birth_date, height_cm, weekly_days, health_notes, start_on) on public.viva_pt_students to authenticated;
