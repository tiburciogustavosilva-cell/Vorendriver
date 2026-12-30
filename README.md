# Voren Driver

Sistema simples para controlar seus gastos:

- **Tela inicial com o carrinho**: um carrinho animado mostra como está o dia, sempre com os valores reais e sem cobrança:
  - **Feliz**: "Meta batida! Sobraram R$ X de lucro."
  - **Médio**: "Faltam R$ X para hoje."
  - **Cansado**: o dia acabou abaixo da meta, ou passaram 2 dias de trabalho sem lançamento. "Dia fraco acontece. Com + R$ X por dia, você recupera até [data]."
  - **Descansando**: dia de folga, sem meta.
- **Incentivo**:
  - Ao salvar um lançamento aparecem na hora o lucro do dia e quanto falta para a meta.
  - **Sequência**: dias seguidos com lançamento. As folgas não quebram a sequência, e dá para lançar um dia com até 2 dias de atraso.
  - Sequências de 7, 15, 30 e 60 dias liberam cores e acessórios para o carrinho.
  - **Resumo da semana**: lucro, melhor dia e comparação com a semana anterior.
- **Lançamento rápido**: digite só quanto fez (ou fale), com combustível e km de costume em um toque. Dá para somar ao longo do dia, marcar "Não rodei", repetir gastos comuns e colocar em dia a semana de uma vez.
- **Notificações** no celular e no computador (veja [Notificações](#notificações)): lembrete de lançar o dia, conta vencendo (3 dias antes e no dia), meta batida e resumo semanal.
- **Gastos fixos**: contas mensais (aluguel, internet, academia...). Os ativos contam no total de todo mês.
- **Gastos do dia**: lançamentos do dia a dia (alimentação, combustível, mercado...).
- **Ganhos**: freelas, vendas e outras entradas de dinheiro do mês.
- **Ganhos fixos**: entradas mensais (salário etc.). Os ativos contam nos ganhos de todo mês.
- **Resumo do mês**: ganhos, total de fixos, total do dia a dia, total de gastos, saldo (ganhos − gastos), gasto de hoje e divisão por categoria.
- **Uber**: registro do dia com faturamento, combustível, km rodado (e km sem passageiro) e horas trabalhadas.
  - **Três níveis de meta**: **mínima** (paga as contas, o dia a dia e o combustível), **ideal** (+ reserva de manutenção e reservas pessoais) e **dos sonhos** (+ objetivos).
  - **Meta dinâmica por vencimento**: para cada conta dos próximos 30 dias, (contas até a data + gastos do dia a dia previstos − ganhos fixos − saldo disponível) ÷ dias de trabalho até a data, pulando as folgas. Vale o vencimento mais apertado, então uma conta de R$ 900 em 5 dias pesa mais que uma em 25. A meta é calculada no início do dia: se você fizer menos hoje, a de amanhã sobe.
  - **Indicadores**: ganho, custo e lucro por km e por hora, e % de km sem passageiro.
  - **Lucro real**: faturamento − combustível − reserva de manutenção − depreciação − parcela/aluguel/seguro (gastos com a categoria "Veículo").
  - **Reserva de manutenção**: cada item (pneu, óleo, freio...) vira um custo por km. Ex.: pneus de R$ 1.600 a cada 40.000 km = R$ 0,04/km. Gastos lançados na categoria "Manutenção" saem da reserva.
- **Reservas pessoais**: emergência, férias, IPVA, seguro, impostos/INSS e objetivos. Cada uma tem um valor e uma data, ou um valor por mês, e vira um valor por dia de trabalho na meta. O que você guarda sai do saldo disponível para as contas; o que você usa volta para ele.
- **Simulador**:
  - **E se...?**: gasolina mais cara e folgas a mais, com o efeito nas metas, no líquido do mês e na falta prevista para as contas.
  - **Etanol ou gasolina**: custo por km pelo consumo real do seu carro (km/l), que o sistema também estima pelos seus registros de km e combustível.
  - **Alugar ou financiar**: custo total e por mês no mesmo prazo, com juros, seguro, IPVA, manutenção, o que a entrada renderia e a revenda no fim.
- **Corrida por fora**: saída, destino e valor por km, minuto ou hora, e o app calcula o preço. A rota vem dos servidores públicos do OpenStreetMap (sem trânsito e com uso moderado): sugestões de endereço enquanto digita, CEP pelo ViaCEP; troque o serviço em `web/src/lib/places.js` antes de publicar para muita gente.
- **Contas (calendário)**: vencimentos e ganhos fixos dos próximos 30 dias, com aviso antecipado do tipo "nesse ritmo, vão faltar R$ 180 para o aluguel do dia 10".
- **Período dos resultados**: este mês, 3 meses, ano ou datas personalizadas, no resumo, nos lançamentos e nos gráficos.
- **Relatórios**: gráficos de ganhos x gastos, saldo por mês, gastos por categoria, gastos por dia e faturamento da Uber por dia.
- Navegação entre meses, edição e exclusão de lançamentos.
- **Profissão**: motorista de aplicativo ou motoboy. É o primeiro passo depois do cadastro e também aparece para quem já tinha conta e não escolheu. Dá para mudar em Mais > Conta. No mesmo passo a pessoa escolhe o combustível (gasolina, etanol ou elétrico), que muda em Mais > Meu carro e manutenção. Para o motoboy, o carrinho vira uma moto e os textos falam de entregas.
- **Carro ou moto elétrica**: com o combustível “Elétrico”, o app fala de recarga no lugar de combustível, e o simulador compara carregar em casa ou no eletroposto. A recarga tem categoria e referência por dia próprias: depois da troca, a meta ignora o que foi gasto com a outra energia.
- **Tutorial**: abre no primeiro acesso e pode ser revisto pelo menu lateral ou em Mais. Num banco que já existe, rode `npm run db:migrate` antes de atualizar a API.
- **Endereços**: `/` é o site (funcionalidades, preço e dúvidas), para todos. `/login` e `/cadastro` são a entrada, e `/painel` é o app. `/admin` é a área dos administradores. Sem login, `/painel` leva ao login e volta para a mesma tela depois de entrar. Com login, `/login` leva ao painel. Links antigos do app em `/` (`/?tela=...`) e o app instalado na tela inicial vão direto para `/painel`. O preço mostrado no site fica em `web/src/landing/Landing.jsx` (troque junto com `BILLING_PRICE`).
- Login por e-mail e senha. Cada usuário só vê os próprios dados.
- **Assinatura** (veja [Pagamentos](#pagamentos-asaas)): 7 dias grátis e depois R$ 9,90 por mês no Pix ou no cartão, pelo Asaas.

## Arquitetura

```
Navegador ──► web/ (React + Vite, porta 5173)
                │  /api/* (proxy do Vite)
                ▼
              server/ (Node + Express, porta 3001)
                │  SQL (pg)
                ▼
              Postgres (Docker, porta 5432)
```

| Pasta / arquivo | Para que serve |
|---|---|
| `docker-compose.yml` | Sobe o Postgres local no Docker |
| `docker-stack.yml` | Produção: Swarm + Traefik |
| `Dockerfile` | Imagem única: API + front-end compilado |
| `.github/workflows/docker-build.yml` | Compila a imagem e publica no Docker Hub |
| `server/` | API: login (JWT em cookie httpOnly), CRUD dos lançamentos e registro do dia na Uber |
| `server/db/schema.sql` | Tabelas do banco |
| `server/scripts/import-supabase.js` | Importa os dados antigos do Supabase |
| `web/` | Front-end React (telas, cálculos da meta e gráficos) |
| `docs/UX-atual.md` | Telas, navegação e regras de aparência |
| `web/public/sw.js`, `web/public/manifest.webmanifest` | Service worker (recebe as notificações) e dados para instalar o app |

A segurança fica na API: toda consulta é filtrada pelo usuário logado. O front-end nunca acessa o banco diretamente.

## Requisitos

- [Node.js](https://nodejs.org) 22 ou mais novo
- [Docker Desktop](https://www.docker.com/products/docker-desktop/)

## Como rodar

```bash
# 1. Instalar as dependências (raiz, server e web)
npm run setup

# 2. Criar o arquivo de configuração da API
cp server/.env.example server/.env
#    e troque JWT_SECRET por um texto longo e aleatório:
#    node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"

# 3. Subir o Postgres (com o Docker Desktop aberto)
npm run db:up

# 4. Rodar a API e o front-end juntos
npm run dev
```

Abra http://localhost:5173. Na primeira vez, clique em **Criar conta**.

As tabelas são criadas automaticamente na primeira vez que o banco sobe. Para aplicar o `schema.sql` de novo num banco que já existe, rode `npm run db:migrate` (pode rodar quantas vezes quiser).

## Produção (Docker Swarm + Traefik)

Cada push na `main` compila e publica `octavio888/vd:latest` no Docker Hub (precisa do secret `DOCKERHUB_TOKEN` no repositório do GitHub). É uma imagem só: a API serve também o front-end, no mesmo domínio.

1. Crie um banco vazio no Postgres do servidor: `create database vorendriver;`. As tabelas são criadas sozinhas toda vez que o app sobe.
2. Aponte o domínio para o servidor.
3. Suba o `docker-stack.yml` com estas variáveis:

| Variável | |
|---|---|
| `APP_HOST` | Domínio do app, sem `https://` |
| `DATABASE_URL` | `postgres://usuario:senha@host:5432/vorendriver` |
| `JWT_SECRET` | Texto longo e aleatório |
| `VAPID_*`, `ASAAS_*`, `BILLING_*` | Opcionais, iguais às do `server/.env.example` |

```bash
docker stack deploy --with-registry-auth -c docker-stack.yml vorendriver
```

O webhook do Asaas fica em `https://APP_HOST/api/billing/webhook`.

## Google (busca e compartilhamento)

O `npm run build` do front-end roda também o `web/scripts/prerender.mjs`, que deixa o site pronto para o Google:

- `index.html`: o site (`/`) já em HTML, com descrição, imagem de compartilhamento (`web/public/og-image.png`, 1200×630) e dados estruturados (aplicativo, preço e dúvidas). O Google e o WhatsApp leem sem precisar de JavaScript.
- `app.html`: a página do app, entregue em `/login`, `/cadastro` e `/painel` com `noindex` (fora da busca).
- `robots.txt` e `sitemap.xml`.

O endereço usado nessas páginas vem de `SITE_URL` na hora do build (padrão `https://driver.voren.tech`). Os textos da busca ficam no começo do `prerender.mjs`.

Para o Google encontrar o site: no [Search Console](https://search.google.com/search-console), adicione a propriedade do domínio `voren.tech`, confirme pelo registro TXT no DNS, envie `https://driver.voren.tech/sitemap.xml` em **Sitemaps** e peça a indexação de `https://driver.voren.tech/` em **Inspeção de URL**.

## Área dos administradores (/admin)

`/admin` tem login próprio, separado do login dos motoristas: outro cookie (12 horas), outra tabela (`admins`) e nenhum cadastro pela tela. Mostra:

- **Visão geral**: usuários (total, novos hoje, na semana e em 30 dias), receita por mês das assinaturas, contas em teste grátis (e quantas terminam em 3 dias), usuários ativos, cadastros por dia, situação das contas, assinaturas no Asaas (Pix ou cartão), perfil (motorista, motoboy, elétrico) e uso do app.
- **Usuários**: busca por e-mail, filtros por situação e profissão, ordem e planilha para o Excel. A ficha de cada conta mostra o acesso, a assinatura, os totais de uso (não os lançamentos de cada pessoa) e as ações: dar dias grátis, encerrar o teste, reler a assinatura no Asaas, gerar senha provisória e excluir a conta (cancela a assinatura no Asaas antes).
- **Registro**: tudo o que cada administrador fez nas contas (`admin_log`).

Para criar um administrador (ou trocar a senha dele), edite e rode `server/scripts/criar-admin.sql` no pgAdmin. Senha errada 5 vezes seguidas bloqueia aquele e-mail por 15 minutos. Para tirar o acesso: `update admins set active = false where email = '...'` (vale na hora).

## Notificações

O servidor confere a cada minuto quem já chegou no horário escolhido e envia **no máximo 1 notificação por dia** por pessoa (Web Push com chaves VAPID). Se houver mais de um motivo no mesmo dia, a ordem de prioridade é:

1. **Conta vencendo**, 3 dias antes ou no dia.
2. **Lembrete de lançamento**. Não é enviado em dia de folga, em dia marcado como "Não rodei" nem se o dia já foi lançado. O toque abre direto o lançamento.
3. **Meta batida.**
4. **Resumo semanal**, uma vez por semana, se você rodou na semana anterior.

A notificação não mostra valores em R$. Ao tocar nela, o app abre na tela certa (contas, Uber ou resumo da semana). Os avisos de conta também aparecem dentro do app, no Início e em Contas.

**Configuração**
- Em **Mais → Notificações** você escolhe o horário, o fuso (o padrão é America/Sao_Paulo), os tipos de aviso e as folgas, ou desliga tudo. Cada aparelho é ativado separadamente.
- O pedido de permissão só aparece depois do primeiro lançamento, num botão que explica para que servem os avisos.

**Chaves VAPID**
1. Gere as chaves com `npx web-push generate-vapid-keys`.
2. Coloque as duas em `server/.env`, junto com um contato seu em `VAPID_SUBJECT` (`mailto:voce@exemplo.com`).
3. A chave **privada fica só no servidor**. O navegador só recebe a pública.
4. Sem as chaves, o app continua funcionando, apenas sem notificações.

**No celular**
- As notificações exigem **HTTPS**. Em `http://localhost` elas funcionam só no próprio computador.
- Para usar no celular, publique o app com HTTPS. Para testar, um túnel como Cloudflare Tunnel ou ngrok resolve.
- **iPhone/iPad** (iOS 16.4 ou mais novo): no Safari, toque em **Compartilhar → Adicionar à Tela de Início** e ative os avisos pelo ícone criado. O app mostra esse passo a passo quando abre no iPhone.

## Pagamentos (Asaas)

Conta nova ganha **7 dias grátis**. Depois, a assinatura custa **R$ 9,90 por mês**, no Pix ou no cartão de crédito. Sem pagamento, o app abre só a tela de assinar, e os dados continuam guardados.

- **Como paga**: o app cria a assinatura no Asaas e abre a página de pagamento do próprio Asaas. O app nunca vê os dados do cartão, e o CPF vai só para o Asaas, sem ficar salvo no banco.
- **Cartão**: renova sozinho todo mês. **Pix**: o Asaas gera uma cobrança por mês, e o app mostra o botão para pagar.
- **Acesso**: cada pagamento confirmado libera o app até a próxima cobrança, com **3 dias de tolerância**. Quem assina durante o teste grátis só paga a primeira quando o teste acaba.
- **Cancelar**: em Mais > Assinatura. O acesso continua até o fim do período já pago.
- **Quem já tinha conta** ganha 7 dias a partir do `npm run db:migrate`.
- **Sem `ASAAS_API_KEY`** a cobrança fica desligada e todo mundo usa o app de graça.

O Asaas é a fonte da verdade. O webhook, o botão "Já paguei" e a volta da página de pagamento fazem o servidor reler a assinatura no Asaas. Então dá para testar no computador mesmo sem webhook.

**Configurar (sandbox)**
1. Rode `npm run db:migrate` (cria a tabela `subscriptions` e o teste grátis).
2. No `server/.env`, coloque `ASAAS_API_KEY=` com a chave do sandbox, colada como está (começa com `$aact_`), e `ASAAS_ENV=sandbox`.
3. Webhook, para o status mudar sozinho:
   - Exponha a API com um túnel (`cloudflared tunnel --url http://localhost:3001` ou `ngrok http 3001`).
   - No Asaas, abra **Integrações → Webhooks** e use a URL `https://SEU-TUNEL/api/billing/webhook`.
   - Gere um token e coloque o mesmo valor em `ASAAS_WEBHOOK_TOKEN`.
   - Marque os eventos de **cobranças** e de **assinaturas**.
4. Para testar o bloqueio sem esperar 7 dias: `docker compose exec db psql -U financa -c "update users set trial_ends_at = now() where email = 'voce@exemplo.com'"`.
5. Para simular o pagamento no sandbox, abra a cobrança no painel e confirme o pagamento, ou chame `POST https://api-sandbox.asaas.com/v3/sandbox/payment/{id}/confirm`. Depois toque em "Já paguei" no app.

**Produção**: troque pela chave de produção, use `ASAAS_ENV=production` e cadastre o webhook com o endereço HTTPS real da API.

## Trazer os dados do Supabase (uma vez só)

O script copia os usuários (com as **mesmas senhas**) e todos os lançamentos, mantendo os mesmos IDs.

1. No Supabase, abra **Project Settings → Database → Connection string** e copie a string do **Session pooler**. Troque `[YOUR-PASSWORD]` pela senha do banco. Se não lembrar a senha, dá para redefinir nessa mesma tela.
2. Cole em `server/.env`:
   ```
   SUPABASE_DB_URL=postgresql://postgres.xxxx:SUA-SENHA@aws-0-sa-east-1.pooler.supabase.com:5432/postgres
   ```
3. Com o banco local rodando (`npm run db:up`), rode:
   ```bash
   npm run db:import
   ```
   No final aparece uma tabela com quantas linhas vieram de cada tabela. Pode rodar de novo sem duplicar nada.
4. Depois de conferir que está tudo certo, apague a linha `SUPABASE_DB_URL` do `server/.env`.

## Comandos

| Comando | O que faz |
|---|---|
| `npm run dev` | API + front-end com recarga automática |
| `npm run db:up` / `npm run db:down` | Liga / desliga o Postgres (os dados ficam no volume `pgdata`) |
| `npm run db:migrate` | Aplica o `server/db/schema.sql` |
| `npm run db:import` | Importa os dados do Supabase |
| `docker compose exec db psql -U financa` | Abre o terminal SQL do banco |

## API

Todas as rotas ficam em `/api` e, exceto as de login, exigem a sessão.

| Método | Rota | |
|---|---|---|
| POST | `/auth/register`, `/auth/login`, `/auth/logout` | Cadastro, login e saída |
| GET | `/auth/me` | Usuário logado (ou `null`) |
| PUT | `/auth/profession` | `{ profession, electric?, fuel_type? }`: profissão (`motorista` ou `motoboy`), se o veículo é elétrico e o combustível (`gasolina` ou `etanol`). O que não vier continua como está |
| GET | `/daily-expenses?start=&end=`, `/incomes?start=&end=` | Lançamentos com data no período (`start` ≤ data < `end`) |
| GET | `/fixed-expenses`, `/fixed-incomes` | Lançamentos mensais |
| POST / PATCH / DELETE | `/<recurso>` e `/<recurso>/:id` | Criar, alterar (inclui `{ "active": false }`) e excluir |
| POST | `/uber/days` | `{ date, amount, fuel, km_total, km_empty, hours }`: grava o ganho, o combustível e os km/horas numa transação só |
| PUT / DELETE | `/uber/days/:id` | Edita o dia inteiro (ganho, combustível, km e horas) ou exclui. Um registro por data: lançar de novo a mesma data responde 409 com o `dayId` existente |
| PUT / DELETE | `/uber/skips/:date` | Marca ou desmarca o dia como "Não rodei" (vale como folga). Recusa data futura e dia com faturamento |
| GET | `/stats` | Sequência de lançamentos, recompensas liberadas e resumo das últimas semanas |
| GET / PUT | `/settings` | Configurações do motorista (folgas, carro, combustível, cor e acessório do carrinho) |
| GET / POST / PUT / DELETE | `/reserves`, `/reserves/:id/moves` | Reservas pessoais e o que foi guardado ou usado |
| GET | `/push` | Chave pública VAPID, preferências e número de aparelhos ativados |
| PUT | `/push/prefs` | Horário, fuso, tipos de aviso, ligado/desligado |
| POST | `/push/subscribe`, `/push/unsubscribe`, `/push/test` | Ativar ou desativar este aparelho, enviar um teste |
| GET | `/push/preview` | Qual notificação seria enviada agora, sem enviar |
| GET | `/billing` (`?sync=1` relê no Asaas) | Teste grátis, assinatura e cobrança em aberto. Funciona mesmo sem acesso |
| POST | `/billing/checkout` | `{ billingType: "PIX" ou "CREDIT_CARD", name?, cpfCnpj? }`: assina ou troca a forma de pagamento. Responde com o link da cobrança |
| POST | `/billing/cancel` | Cancela a renovação |
| POST | `/billing/webhook` | Webhook do Asaas (sem login; confere o cabeçalho `asaas-access-token`) |

Sem teste grátis nem assinatura em dia, as rotas do app respondem **402** e o app mostra a tela de assinatura.
