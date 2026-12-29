-- =============================================================
--  Gera o SQL com os dados do Supabase para colar no banco do Voren
--
--  1. No Supabase, abra o SQL Editor, cole este arquivo e clique em Run.
--  2. A resposta é uma linha só, na coluna "script". Copie o texto inteiro dela.
--  3. No pgAdmin, abra o Query Tool no banco do Voren, cole e aperte F5.
--
--  - Este arquivo só lê o Supabase: não muda nada lá.
--  - O SQL gerado mantém os IDs e as senhas (os logins continuam funcionando),
--    pode rodar mais de uma vez sem duplicar e é tudo ou nada.
-- =============================================================

select concat_ws(E'\n',
  'begin;',

  (select string_agg(format(
     'insert into users (id, email, password_hash, created_at) values (%L, %L, %L, %L) on conflict (id) do nothing;',
     id, lower(email), encrypted_password, created_at), E'\n' order by created_at)
     from auth.users
    where email is not null and encrypted_password is not null and encrypted_password <> ''),

  (select string_agg(format(
     'insert into fixed_expenses (id, user_id, description, category, amount, due_day, active, created_at) values (%L, %L, %L, %L, %L, %L, %L, %L) on conflict (id) do nothing;',
     id, user_id, description, category, amount, due_day, active, created_at), E'\n' order by created_at)
     from public.fixed_expenses),

  (select string_agg(format(
     'insert into daily_expenses (id, user_id, description, category, amount, spent_on, created_at) values (%L, %L, %L, %L, %L, %L, %L) on conflict (id) do nothing;',
     id, user_id, description, category, amount, spent_on, created_at), E'\n' order by created_at)
     from public.daily_expenses),

  (select string_agg(format(
     'insert into incomes (id, user_id, description, category, amount, received_on, created_at) values (%L, %L, %L, %L, %L, %L, %L) on conflict (id) do nothing;',
     id, user_id, description, category, amount, received_on, created_at), E'\n' order by created_at)
     from public.incomes),

  (select string_agg(format(
     'insert into fixed_incomes (id, user_id, description, category, amount, receive_day, active, created_at) values (%L, %L, %L, %L, %L, %L, %L, %L) on conflict (id) do nothing;',
     id, user_id, description, category, amount, receive_day, active, created_at), E'\n' order by created_at)
     from public.fixed_incomes),

  'commit;',

  -- Conferência: aparece no pgAdmin depois de gravar
  format(
    'select ''usuários'' as tabela, %s as no_supabase, (select count(*) from users where id in (%s)) as no_voren',
    (select count(*) from auth.users where email is not null and encrypted_password is not null and encrypted_password <> ''),
    coalesce((select string_agg(quote_literal(id) || '::uuid', ',') from auth.users
               where email is not null and encrypted_password is not null and encrypted_password <> ''), 'null')),
  format('union all select ''lançamentos'', %s, (select (select count(*) from fixed_expenses where user_id in (%2$s)) + (select count(*) from daily_expenses where user_id in (%2$s)) + (select count(*) from incomes where user_id in (%2$s)) + (select count(*) from fixed_incomes where user_id in (%2$s)));',
    (select count(*) from public.fixed_expenses) + (select count(*) from public.daily_expenses)
      + (select count(*) from public.incomes) + (select count(*) from public.fixed_incomes),
    coalesce((select string_agg(quote_literal(id) || '::uuid', ',') from auth.users
               where email is not null and encrypted_password is not null and encrypted_password <> ''), 'null'))
) as script;
