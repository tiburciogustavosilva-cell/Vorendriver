-- =============================================================
--  Traz os dados do Supabase para o banco do Voren, pelo pgAdmin
--  (faz o mesmo que scripts/import-supabase.js, sem precisar do Node)
--
--  1. No pgAdmin, abra o Query Tool no banco que o Voren usa no servidor.
--  2. Troque a linha da conexão abaixo pela "Connection string" do Supabase
--     (Project Settings > Database > Session pooler), com a senha no lugar de [YOUR-PASSWORD].
--  3. Execute tudo (F5).
--
--  - Mantém os IDs e as senhas: os logins do Supabase continuam funcionando.
--  - Pode rodar mais de uma vez: o que já existe é mantido como está.
--  - Se der erro, nada é gravado.
-- =============================================================

create extension if not exists dblink;

select dblink_connect(
  'supabase',
  'postgresql://postgres.xxxx:SENHA@aws-0-sa-east-1.pooler.supabase.com:5432/postgres?sslmode=require'
);

-- 1. Lê tudo do Supabase para tabelas temporárias (só nesta sessão)
drop table if exists sb_users, sb_fixed_expenses, sb_daily_expenses, sb_incomes, sb_fixed_incomes;

create temp table sb_users as
select * from dblink('supabase', $q$
  select id, lower(email), encrypted_password, created_at
    from auth.users
   where email is not null and encrypted_password is not null and encrypted_password <> ''
$q$) as t(id uuid, email text, password_hash text, created_at timestamptz);

create temp table sb_fixed_expenses as
select * from dblink('supabase', $q$
  select id, user_id, description, category, amount, due_day, active, created_at from public.fixed_expenses
$q$) as t(id uuid, user_id uuid, description text, category text, amount numeric(12, 2), due_day smallint, active boolean, created_at timestamptz);

create temp table sb_daily_expenses as
select * from dblink('supabase', $q$
  select id, user_id, description, category, amount, spent_on, created_at from public.daily_expenses
$q$) as t(id uuid, user_id uuid, description text, category text, amount numeric(12, 2), spent_on date, created_at timestamptz);

create temp table sb_incomes as
select * from dblink('supabase', $q$
  select id, user_id, description, category, amount, received_on, created_at from public.incomes
$q$) as t(id uuid, user_id uuid, description text, category text, amount numeric(12, 2), received_on date, created_at timestamptz);

create temp table sb_fixed_incomes as
select * from dblink('supabase', $q$
  select id, user_id, description, category, amount, receive_day, active, created_at from public.fixed_incomes
$q$) as t(id uuid, user_id uuid, description text, category text, amount numeric(12, 2), receive_day smallint, active boolean, created_at timestamptz);

select dblink_disconnect('supabase');

-- 2. Grava no banco do Voren, tudo ou nada
begin;

-- Um e-mail que já tem conta aqui com outro ID travaria a cópia: para antes e mostra quais são
do $$
declare dup text;
begin
  select string_agg(s.email, ', ') into dup
    from sb_users s join users u on u.email = s.email and u.id <> s.id;
  if dup is not null then
    raise exception 'Estes e-mails já têm conta no sistema (com outro ID): %. Nada foi gravado.', dup;
  end if;
end $$;

insert into users (id, email, password_hash, created_at)
select id, email, password_hash, created_at from sb_users
on conflict (id) do nothing;

insert into fixed_expenses (id, user_id, description, category, amount, due_day, active, created_at)
select * from sb_fixed_expenses
on conflict (id) do nothing;

insert into daily_expenses (id, user_id, description, category, amount, spent_on, created_at)
select * from sb_daily_expenses
on conflict (id) do nothing;

insert into incomes (id, user_id, description, category, amount, received_on, created_at)
select * from sb_incomes
on conflict (id) do nothing;

insert into fixed_incomes (id, user_id, description, category, amount, receive_day, active, created_at)
select * from sb_fixed_incomes
on conflict (id) do nothing;

commit;

-- 3. Resultado: quanto havia no Supabase e quanto disso já está no Voren
select 'usuários' as tabela, (select count(*) from sb_users) as no_supabase,
       (select count(*) from users x join sb_users s using (id)) as no_voren
union all
select 'gastos fixos', (select count(*) from sb_fixed_expenses),
       (select count(*) from fixed_expenses x join sb_fixed_expenses s using (id))
union all
select 'gastos do dia', (select count(*) from sb_daily_expenses),
       (select count(*) from daily_expenses x join sb_daily_expenses s using (id))
union all
select 'ganhos', (select count(*) from sb_incomes),
       (select count(*) from incomes x join sb_incomes s using (id))
union all
select 'ganhos fixos', (select count(*) from sb_fixed_incomes),
       (select count(*) from fixed_incomes x join sb_fixed_incomes s using (id));
