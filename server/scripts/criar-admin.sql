-- =============================================================
--  Criar um administrador da área /admin (ou trocar a senha dele)
--  Rode no pgAdmin: Query Tool do banco do Voren Driver.
--  Troque o e-mail, o nome e a senha nas linhas marcadas com <<<.
--  Rodar de novo com o mesmo e-mail só troca o nome e a senha.
-- =============================================================

-- Gera o bcrypt da senha dentro do banco (a senha não fica salva, só o código dela)
create extension if not exists pgcrypto;

-- A tabela já é criada quando o app sobe; aqui só garante que ela existe
create table if not exists admins (
  id            uuid primary key default gen_random_uuid(),
  email         text not null unique check (email = lower(email)),
  name          text,
  password_hash text not null,
  active        boolean not null default true,
  created_at    timestamptz not null default now(),
  last_login_at timestamptz
);

insert into admins (email, name, password_hash)
values (
  lower(trim('admin@seudominio.com')),          -- <<< e-mail do administrador
  'Nome do administrador',                      -- <<< nome
  crypt('TroqueEstaSenha!2026', gen_salt('bf', 10)) -- <<< senha (use uma senha forte, com 12 ou mais caracteres)
)
on conflict (email) do update
  set name = excluded.name, password_hash = excluded.password_hash, active = true;

-- Confere
select email, name, active, created_at, last_login_at from admins order by created_at;

-- -------------------------------------------------------------
--  Outros comandos úteis (tire o -- da frente para usar)
-- -------------------------------------------------------------
-- Tirar o acesso de um administrador (vale na hora, mesmo com ele logado):
-- update admins set active = false where email = 'admin@seudominio.com';

-- Devolver o acesso:
-- update admins set active = true where email = 'admin@seudominio.com';

-- Apagar o administrador (o registro do que ele fez continua):
-- delete from admins where email = 'admin@seudominio.com';
