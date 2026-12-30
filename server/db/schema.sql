-- =============================================================
--  Voren Driver - Banco de dados (Postgres local)
--  Pode ser rodado mais de uma vez sem problema (npm run db:migrate).
--  A segurança (cada usuário só vê os próprios dados) fica na API.
-- =============================================================

-- Usuários (login por e-mail e senha)
create table if not exists users (
  id            uuid primary key default gen_random_uuid(),
  email         text not null unique check (email = lower(email)),
  password_hash text not null,
  created_at    timestamptz not null default now()
);
-- Profissão: nula até a pessoa escolher (o app pede antes de abrir)
alter table users add column if not exists profession text check (profession in ('motorista', 'motoboy'));
-- Carro ou moto elétrica: o gasto do dia com energia entra na categoria 'Recarga' em vez de 'Combustível'
alter table users add column if not exists electric boolean not null default false;
-- Tutorial: abre sozinho no primeiro acesso. A coluna nasce "true" para as contas que já existiam
-- não receberem o tutorial, e o padrão passa a "false" para as contas novas.
alter table users add column if not exists tutorial_seen boolean not null default true;
alter table users alter column tutorial_seen set default false;

-- Gastos fixos mensais (aluguel, internet, academia, etc.)
create table if not exists fixed_expenses (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references users (id) on delete cascade,
  description text not null check (char_length(description) between 1 and 120),
  category    text not null default 'Outros',
  amount      numeric(12, 2) not null check (amount >= 0),
  due_day     smallint check (due_day between 1 and 31),
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

-- Gastos do dia a dia (alimentação, combustível, etc.)
create table if not exists daily_expenses (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references users (id) on delete cascade,
  description text not null check (char_length(description) between 1 and 120),
  category    text not null default 'Outros',
  amount      numeric(12, 2) not null check (amount > 0),
  spent_on    date not null default current_date,
  created_at  timestamptz not null default now()
);

-- Ganhos (freela, vendas, Uber, etc.)
create table if not exists incomes (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references users (id) on delete cascade,
  description text not null check (char_length(description) between 1 and 120),
  category    text not null default 'Outros ganhos',
  amount      numeric(12, 2) not null check (amount > 0),
  received_on date not null default current_date,
  created_at  timestamptz not null default now()
);

-- Ganhos fixos mensais (salário, aluguel recebido, etc.)
create table if not exists fixed_incomes (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references users (id) on delete cascade,
  description text not null check (char_length(description) between 1 and 120),
  category    text not null default 'Salário',
  amount      numeric(12, 2) not null check (amount >= 0),
  receive_day smallint check (receive_day between 1 and 31),
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

create index if not exists fixed_expenses_user_idx on fixed_expenses (user_id);
create index if not exists daily_expenses_user_date_idx on daily_expenses (user_id, spent_on);
create index if not exists incomes_user_date_idx on incomes (user_id, received_on);
create index if not exists fixed_incomes_user_idx on fixed_incomes (user_id);

-- -------------------------------------------------------------
--  Motorista: dias rodados, manutenção e configurações
-- -------------------------------------------------------------

-- Dados de cada dia rodado (o faturamento fica em incomes e o combustível em daily_expenses)
create table if not exists work_logs (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references users (id) on delete cascade,
  income_id       uuid not null references incomes (id) on delete cascade,
  fuel_expense_id uuid references daily_expenses (id) on delete set null,
  km_total        numeric(7, 1) check (km_total >= 0),   -- km rodados no dia (com e sem passageiro)
  km_empty        numeric(7, 1) check (km_empty >= 0),   -- desses, km sem passageiro
  hours           numeric(4, 2) check (hours between 0 and 24),
  created_at      timestamptz not null default now(),
  check (km_empty is null or km_total is null or km_empty <= km_total)
);
create index if not exists work_logs_user_idx on work_logs (user_id);
create index if not exists work_logs_income_idx on work_logs (income_id);

-- Dias marcados como "Não rodei": contam como folga (não quebram a sequência, sem lembrete e sem meta)
create table if not exists skipped_days (
  user_id    uuid not null references users (id) on delete cascade,
  day        date not null,
  created_at timestamptz not null default now(),
  primary key (user_id, day)
);

-- Itens de manutenção: custo e duração em km (ex.: pneus R$ 1.600 a cada 40.000 km)
create table if not exists maintenance_items (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references users (id) on delete cascade,
  description text not null check (char_length(description) between 1 and 120),
  cost        numeric(12, 2) not null check (cost > 0),
  interval_km integer not null check (interval_km > 0),
  created_at  timestamptz not null default now()
);
create index if not exists maintenance_items_user_idx on maintenance_items (user_id);

-- Configurações do motorista (uma linha por usuário)
create table if not exists driver_settings (
  user_id          uuid primary key references users (id) on delete cascade,
  car_value        numeric(12, 2) not null default 0 check (car_value >= 0),
  depreciation_pct numeric(5, 2) not null default 10 check (depreciation_pct between 0 and 100),
  days_off         smallint[] not null default '{}',     -- folgas: 0 = domingo ... 6 = sábado
  km_per_day       numeric(7, 1) not null default 150 check (km_per_day >= 0),
  ref_revenue      numeric(12, 2) not null default 290 check (ref_revenue >= 0),
  ref_fuel         numeric(12, 2) not null default 90 check (ref_fuel >= 0),
  updated_at       timestamptz not null default now()
);

-- Referência de recarga por dia (elétrico), separada da de combustível: trocar de veículo não apaga nenhuma das duas
alter table driver_settings add column if not exists ref_charge numeric(12, 2) not null default 0 check (ref_charge >= 0);

-- Combustível: preço e consumo real (km/l) de cada combustível
alter table driver_settings add column if not exists fuel_type text not null default 'gasolina' check (fuel_type in ('gasolina', 'etanol'));
alter table driver_settings add column if not exists price_gas numeric(6, 3) not null default 0 check (price_gas >= 0);
alter table driver_settings add column if not exists price_ethanol numeric(6, 3) not null default 0 check (price_ethanol >= 0);
alter table driver_settings add column if not exists kml_gas numeric(5, 2) not null default 0 check (kml_gas >= 0);
alter table driver_settings add column if not exists kml_ethanol numeric(5, 2) not null default 0 check (kml_ethanol >= 0);

-- -------------------------------------------------------------
--  Reservas pessoais (emergência, férias, IPVA, seguro, impostos/INSS, objetivo...)
-- -------------------------------------------------------------
create table if not exists personal_reserves (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references users (id) on delete cascade,
  kind           text not null check (kind in ('emergencia', 'ferias', 'ipva', 'seguro', 'impostos', 'objetivo', 'outro')),
  name           text not null check (char_length(name) between 1 and 120),
  target_amount  numeric(12, 2) check (target_amount > 0),   -- quanto quer juntar
  target_date    date,                                      -- até quando (ex.: vencimento do IPVA)
  monthly_amount numeric(12, 2) check (monthly_amount > 0), -- ou quanto guardar por mês
  created_at     timestamptz not null default now(),
  check (monthly_amount is not null or (target_amount is not null and target_date is not null))
);
create index if not exists personal_reserves_user_idx on personal_reserves (user_id);

-- Movimentos: valor guardado (positivo) ou usado (negativo)
create table if not exists reserve_moves (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references users (id) on delete cascade,
  reserve_id uuid not null references personal_reserves (id) on delete cascade,
  amount     numeric(12, 2) not null check (amount <> 0),
  moved_on   date not null default current_date,
  created_at timestamptz not null default now()
);
create index if not exists reserve_moves_user_date_idx on reserve_moves (user_id, moved_on);
create index if not exists reserve_moves_reserve_idx on reserve_moves (reserve_id);

-- -------------------------------------------------------------
--  Carrinho (cor e acessório desbloqueados pela sequência)
-- -------------------------------------------------------------
alter table driver_settings add column if not exists car_color text not null default 'azul'
  check (car_color in ('azul', 'verde', 'laranja', 'roxo', 'dourado'));
alter table driver_settings add column if not exists car_accessory text not null default 'nenhum'
  check (car_accessory in ('nenhum', 'bone', 'oculos', 'antena', 'coroa'));

-- -------------------------------------------------------------
--  Notificações push
-- -------------------------------------------------------------
create table if not exists notification_prefs (
  user_id         uuid primary key references users (id) on delete cascade,
  enabled         boolean not null default true,
  send_time       time not null default '20:00',
  timezone        text not null default 'America/Sao_Paulo',
  notify_reminder boolean not null default true,  -- lembrete de lançamento
  notify_bills    boolean not null default true,  -- conta vencendo em 3 dias e no dia
  notify_goal     boolean not null default true,  -- meta batida
  notify_weekly   boolean not null default true,  -- resumo semanal
  updated_at      timestamptz not null default now()
);

-- Um aparelho/navegador inscrito (as chaves são do navegador, não segredos do servidor)
create table if not exists push_subscriptions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references users (id) on delete cascade,
  endpoint   text not null unique,
  p256dh     text not null,
  auth       text not null,
  user_agent text,
  created_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user_idx on push_subscriptions (user_id);

-- Histórico de envios: no máximo 1 notificação por dia por usuário
create table if not exists notification_log (
  user_id uuid not null references users (id) on delete cascade,
  sent_on date not null,  -- dia no fuso do usuário
  kind    text not null check (kind in ('bills', 'reminder', 'goal', 'weekly')),
  sent_at timestamptz not null default now(),
  primary key (user_id, sent_on)
);

-- -------------------------------------------------------------
--  Assinatura mensal (Asaas)
-- -------------------------------------------------------------
-- Teste grátis: as contas que já existiam ganham 7 dias a partir desta migração.
-- As contas novas recebem o valor no cadastro (BILLING_TRIAL_DAYS).
alter table users add column if not exists trial_ends_at timestamptz;
update users set trial_ends_at = now() + interval '7 days' where trial_ends_at is null;
alter table users alter column trial_ends_at set default now() + interval '7 days';
alter table users alter column trial_ends_at set not null;

-- Uma linha por usuário que já começou a assinar. O CPF não fica aqui, só no Asaas.
-- Tudo, menos credit_until, é cópia do Asaas, refeita a cada webhook ou "Já paguei".
create table if not exists subscriptions (
  user_id               uuid primary key references users (id) on delete cascade,
  asaas_customer_id     text not null,
  asaas_subscription_id text unique,
  billing_type          text,                  -- PIX ou CREDIT_CARD
  status                text not null default 'none' check (status in ('none', 'pending', 'active', 'overdue', 'canceled')),
  paid_until            date,                  -- o último pagamento confirmado libera o app até esta data
  credit_until          date,                  -- período pago de uma assinatura anterior (ao assinar de novo)
  pending_invoice_url   text,                  -- página do Asaas para pagar a cobrança em aberto
  pending_due_date      date,
  pending_status        text,                  -- PENDING ou OVERDUE
  synced_at             timestamptz,
  updated_at            timestamptz not null default now()
);

-- -------------------------------------------------------------
--  Área dos administradores (/admin)
-- -------------------------------------------------------------
-- Último acesso ao app (atualizado ao abrir o app, no máximo a cada 5 minutos)
alter table users add column if not exists last_seen_at timestamptz;

-- Administradores: login separado do app. Não há cadastro pela tela, só por SQL
-- (veja server/scripts/criar-admin.sql). A senha fica em bcrypt, como a dos usuários.
create table if not exists admins (
  id            uuid primary key default gen_random_uuid(),
  email         text not null unique check (email = lower(email)),
  name          text,
  password_hash text not null,
  active        boolean not null default true,  -- false: perde o acesso na hora
  created_at    timestamptz not null default now(),
  last_login_at timestamptz
);

-- O que cada administrador fez (liberar dias, trocar senha, excluir conta...)
create table if not exists admin_log (
  id          bigserial primary key,
  admin_id    uuid references admins (id) on delete set null,
  admin_email text not null,
  action      text not null,
  user_id     uuid,
  user_email  text,
  details     jsonb,
  created_at  timestamptz not null default now()
);
create index if not exists admin_log_created_idx on admin_log (created_at desc);
create index if not exists admin_log_user_idx on admin_log (user_id);
