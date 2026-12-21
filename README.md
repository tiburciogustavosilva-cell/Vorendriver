# 💰 Controle Financeiro

Sistema simples para controlar seus gastos:

- **Gastos fixos**: contas mensais (aluguel, internet, academia...). Os ativos contam no total de todo mês.
- **Gastos do dia**: lançamentos do dia a dia (alimentação, combustível, mercado...).
- **Ganhos**: freelas, vendas e outras entradas de dinheiro do mês.
- **Ganhos fixos**: entradas mensais (salário etc.). Os ativos contam nos ganhos de todo mês.
- **Resumo do mês**: ganhos, total de fixos, total do dia a dia, total de gastos, saldo (ganhos − gastos), gasto de hoje e divisão por categoria.
- **Uber**: meta diária de faturamento calculada com seus dados e registro rápido do dia.
- **Relatórios**: gráficos de ganhos x gastos, saldo por mês, gastos por categoria, gastos por dia e faturamento da Uber por dia.
- Navegação entre meses, edição e exclusão de lançamentos.
- Dados salvos no **Supabase**, com login por e-mail e senha. Cada usuário só vê os próprios dados.

## Arquivos

| Arquivo | Para que serve |
|---|---|
| `index.html` | Página do sistema |
| `styles.css` | Visual |
| `app.js` | Lógica (telas, cálculos, comunicação com o Supabase) |
| `config.js` | **Sua URL e chave do Supabase** |
| `supabase/schema.sql` | Script que cria as tabelas no banco |

## Configuração (uma vez só)

### 1. Criar o projeto no Supabase
1. Acesse [supabase.com](https://supabase.com), crie uma conta e clique em **New project**.
2. Aguarde o projeto terminar de ser criado.

### 2. Criar as tabelas
1. No painel do projeto, abra **SQL Editor** → **New query**.
2. Cole todo o conteúdo de `supabase/schema.sql` e clique em **Run**.

### 3. Ligar o sistema ao seu projeto
1. No Supabase, vá em **Project Settings** → **API** (ou **API Keys**).
2. Copie a **Project URL** e a chave **anon** (ou **publishable**).
3. Cole os dois valores no arquivo `config.js`.

> A chave anon/publishable pode ficar no navegador: os dados são protegidos pelas regras de segurança (RLS) criadas no passo 2. **Nunca** use a chave `service_role`/`secret` aqui.

### 4. Cadastro sem e-mail
O botão **Criar conta** cadastra o usuário direto em **Authentication**, já confirmado, sem enviar e-mail (função `create_user_no_email`, criada pelo `schema.sql`). Depois de criar, o sistema já entra automaticamente.

### 5. Abrir o sistema
- Jeito mais simples: dê dois cliques em `index.html`.
- Ou, no VS Code, instale a extensão **Live Server**, clique com o botão direito em `index.html` → **Open with Live Server**.

Na primeira vez, clique em **Criar conta**, cadastre seu e-mail e senha e pronto.
