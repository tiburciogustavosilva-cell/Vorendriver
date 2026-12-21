-- =============================================================
--  Controle Financeiro - Banco de dados completo
--  Cole este arquivo inteiro no SQL Editor do Supabase e clique em "Run".
--  Pode ser rodado mais de uma vez sem problema.
-- =============================================================

-- Gastos fixos mensais (aluguel, internet, academia, etc.)
create table if not exists public.fixed_expenses (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  description text not null check (char_length(description) between 1 and 120),
  category    text not null default 'Outros',
  amount      numeric(12, 2) not null check (amount >= 0),
  due_day     smallint check (due_day between 1 and 31),
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

-- Gastos do dia a dia (alimentação, combustível, etc.)
create table if not exists public.daily_expenses (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  description text not null check (char_length(description) between 1 and 120),
  category    text not null default 'Outros',
  amount      numeric(12, 2) not null check (amount > 0),
  spent_on    date not null default current_date,
  created_at  timestamptz not null default now()
);

create index if not exists fixed_expenses_user_idx on public.fixed_expenses (user_id);
create index if not exists daily_expenses_user_date_idx on public.daily_expenses (user_id, spent_on);

-- -------------------------------------------------------------
--  Segurança: cada usuário só vê e altera os próprios dados
-- -------------------------------------------------------------
alter table public.fixed_expenses enable row level security;
alter table public.daily_expenses enable row level security;

grant select, insert, update, delete on public.fixed_expenses to authenticated;
grant select, insert, update, delete on public.daily_expenses to authenticated;

drop policy if exists "fixed_expenses_own_rows" on public.fixed_expenses;
create policy "fixed_expenses_own_rows" on public.fixed_expenses
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "daily_expenses_own_rows" on public.daily_expenses;
create policy "daily_expenses_own_rows" on public.daily_expenses
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- -------------------------------------------------------------
--  Ganhos (salário, freela, vendas, etc.)
-- -------------------------------------------------------------
create table if not exists public.incomes (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  description text not null check (char_length(description) between 1 and 120),
  category    text not null default 'Outros ganhos',
  amount      numeric(12, 2) not null check (amount > 0),
  received_on date not null default current_date,
  created_at  timestamptz not null default now()
);

create index if not exists incomes_user_date_idx on public.incomes (user_id, received_on);

alter table public.incomes enable row level security;
grant select, insert, update, delete on public.incomes to authenticated;

drop policy if exists "incomes_own_rows" on public.incomes;
create policy "incomes_own_rows" on public.incomes
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- -------------------------------------------------------------
--  Ganhos fixos mensais (salário, aluguel recebido, etc.)
-- -------------------------------------------------------------
create table if not exists public.fixed_incomes (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  description text not null check (char_length(description) between 1 and 120),
  category    text not null default 'Salário',
  amount      numeric(12, 2) not null check (amount >= 0),
  receive_day smallint check (receive_day between 1 and 31),
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

create index if not exists fixed_incomes_user_idx on public.fixed_incomes (user_id);

alter table public.fixed_incomes enable row level security;
grant select, insert, update, delete on public.fixed_incomes to authenticated;

drop policy if exists "fixed_incomes_own_rows" on public.fixed_incomes;
create policy "fixed_incomes_own_rows" on public.fixed_incomes
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- -------------------------------------------------------------
--  Cadastro sem e-mail: cria o usuário já confirmado no Authentication
-- -------------------------------------------------------------
create or replace function public.create_user_no_email(p_email text, p_password text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := gen_random_uuid();
  v_email   text := lower(trim(p_email));
begin
  if v_email is null or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'E-mail inválido.';
  end if;
  if p_password is null or length(p_password) < 6 then
    raise exception 'A senha precisa ter pelo menos 6 caracteres.';
  end if;
  if exists (select 1 from auth.users where email = v_email) then
    raise exception 'Este e-mail já está cadastrado. Faça login.';
  end if;

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change, email_change_token_new
  ) values (
    '00000000-0000-0000-0000-000000000000', v_user_id, 'authenticated', 'authenticated',
    v_email, extensions.crypt(p_password, extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now(),
    '', '', '', ''
  );

  insert into auth.identities (
    id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
  ) values (
    gen_random_uuid(), v_user_id, v_user_id::text,
    jsonb_build_object('sub', v_user_id::text, 'email', v_email, 'email_verified', true),
    'email', now(), now(), now()
  );

  return v_user_id;
end;
$$;

revoke all on function public.create_user_no_email(text, text) from public;
grant execute on function public.create_user_no_email(text, text) to anon, authenticated;

-- Confirma contas que já tinham sido criadas e ficaram esperando o e-mail
update auth.users
set email_confirmed_at = now()
where email_confirmed_at is null;
