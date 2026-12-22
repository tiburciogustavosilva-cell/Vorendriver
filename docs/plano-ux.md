# Plano da reorganização de UX: análise antes de programar

Este plano responde ao briefing de reorganização de UX. Nada foi alterado ainda. Ele traz quatro coisas:
- para onde vai cada parte atual;
- os arquivos afetados;
- as mudanças no banco;
- os riscos.

No fim (seção 8) ficam as 4 correções que mudam regras ou dados. Cada uma precisa de aprovação própria.

**Dado importante sobre o banco hoje:** a conta real tem **0 lançamentos, 0 contas fixas e 0 dias da Uber**, porque a importação do Supabase ainda não foi feita. Por isso nenhuma migração vai mexer em dados reais agora. Mesmo assim, o plano trata dos dados antigos, para o caso de a importação ser feita depois.

---

## 1. Mapa: de onde sai → para onde vai

| Hoje | Novo lugar |
|---|---|
| Barra do topo com ‹ mês › | O mês passa a aparecer **só em Resultados**. O topo vira um cabeçalho simples com o título da tela |
| Painel do carrinho | **Início › card principal**, em versão compacta |
| Sequência 🔥 | **Início**, linha pequena no fim |
| Avisos de conta (painel, aba Uber, aba Contas) | **Início**: só o mais importante. **Contas › A vencer**: todos. Saem da aba Uber |
| Convite para ativar notificações | **Início**, abaixo do lucro do mês. Continua só depois do 1º lançamento |
| Resumo da semana | **Resultados › Resumo** |
| Personalizar carrinho | **Mais › Personalizar carrinho** |
| Notificações | **Mais › Notificações**. As folgas viram só um link para "Dias de trabalho e folgas" |
| 6 cards do mês | **Resultados › Resumo**, como ganhos, gastos e saldo. "Gasto hoje" vai para "Ver mais" |
| "Por categoria" (lateral) | **Resultados › Gráficos**, que junta a rosca e a lista |
| Aba Uber › card da meta | **Início › card principal**: só a ideal, mais a linha da mínima. A dos sonhos só aparece com objetivo cadastrado. Ganha um "Entender minha meta" de 4 linhas, e a tabela atual vai para "Ver cálculo completo" |
| Aba Uber › formulário | **Lançar › Meu dia** |
| Aba Uber › Desempenho / Lucro real | **Resultados › Resumo**: ganho/hora, ganho/km e custo/km visíveis, o resto em "Ver mais" |
| Aba Uber › Dias rodados | **Resultados › Lançamentos**, como item "Dia na Uber", que agora **dá para editar** |
| Aba Uber › Configurações | **Mais**, dividida em: "Dias de trabalho e folgas" e "Meu carro e manutenção" (carro, depreciação, referência, itens de manutenção) |
| Gastos do dia / Ganhos (listas) | **Resultados › Lançamentos**, uma lista única por dia com filtros Todos · Uber · Gastos · Ganhos |
| Gastos do dia / Ganhos (formulários) | **Lançar › Gasto / Ganho** |
| Gastos fixos / Ganhos fixos | **Contas › Fixos** |
| Aba Contas (agenda) | **Contas › A vencer** |
| Aba Reservas | **Contas › Reservas**. O formulário só abre em "Nova reserva" |
| Simulador | **Mais › Simulador**, com uma ferramenta por vez |
| Relatórios | **Resultados › Gráficos**, um por vez, com títulos em forma de pergunta |
| E-mail + Sair | **Mais › Conta e sair** |

**Links das notificações**

| Link | Abre |
|---|---|
| `/?tab=bills` | Contas › A vencer |
| `/?tab=uber` | Início |
| `/?tab=uber&view=semana` | Resultados › Resumo, rolado até o resumo da semana |

O servidor passa a mandar os links novos (`/?tela=contas`, `/?tela=resultados&parte=resumo` …). Os antigos continuam funcionando.

## 2. Como vai funcionar por dentro

- **Navegação sem biblioteca.**
  - Um roteador próprio de ~80 linhas guarda a tela no endereço (`?tela=…&parte=…`) e usa o histórico do navegador.
  - Cada tela, e cada painel aberto (Lançar, detalhes, janelas), vira um passo no histórico. Assim o **Voltar do celular** fecha o painel ou volta à tela anterior.
  - Usar o endereço com `?` evita configurar o servidor para rotas.
- **Dados.** Hoje tudo depende do mês escolhido no topo.
  - Novo: um provedor de dados mantém **sempre o mês atual** carregado (dados do mês, dados do motorista, meta e avisos). É o que alimenta Início, Contas e Lançar.
  - **Resultados** carrega à parte o mês que a pessoa escolher, e reaproveita o atual quando é o mesmo.
  - Depois de qualquer salvamento, as duas partes recarregam.
- **Valores com vírgula.** Os campos de dinheiro passam a ser texto com `inputmode="decimal"` e uma função que entende "1.234,56", "1234,5" e "1234.5".
- **Rascunhos.** Cada formulário do Lançar salva o que foi digitado no aparelho enquanto a pessoa digita. Se o painel fechar ou a internet cair:
  - o rascunho volta ao abrir de novo, com o aviso "Este lançamento ainda não foi salvo";
  - **não há reenvio automático**, para nunca duplicar um lançamento.
- **"Desfazer" no lugar do confirm.**
  - Ao excluir, o item some da tela na hora, mas a exclusão só é enviada ao servidor depois de 8 s (ou ao sair do app).
  - "Desfazer" cancela antes de enviar. Se o app for fechado à força nesses 8 s, o item **volta**, e isso é seguro porque nunca perde dado.
  - Para uma reserva com histórico, abre uma janela própria que diz o que será perdido.
- **"Desfazer" depois de salvar** um lançamento: apaga o que acabou de ser criado. Na edição, volta aos valores anteriores.
- **Avisos com botões.** O toast ganha ações ("Ver resultado", "Desfazer").

## 3. Arquivos afetados

**Front-end: novos**
- `web/src/nav/`: `router.js` (telas e histórico), `AppShell.jsx` (estrutura), `BottomNav.jsx`, `SideNav.jsx` (a partir de 860 px), `Icon.jsx` (ícones SVG)
- `web/src/data/DataProvider.jsx`: dados do mês atual, meta e avisos para todas as telas
- `web/src/screens/Home.jsx`
- `web/src/screens/results/`: `ResultsScreen.jsx`, `ResultsSummary.jsx`, `EntriesList.jsx`, `UberDayDetail.jsx`, `ChartsScreen.jsx`
- `web/src/screens/bills/`: `BillsScreen.jsx`, `Upcoming.jsx`, `FixedList.jsx`, `Reserves.jsx`
- `web/src/screens/more/`: `MoreScreen.jsx`, `WorkDays.jsx`, `CarAndMaintenance.jsx`, `AccountScreen.jsx`
- `web/src/screens/Onboarding.jsx`
- `web/src/launch/`: `LaunchSheet.jsx`, `DayForm.jsx`, `EntryForm.jsx`, `CategoryPicker.jsx`
- `web/src/ui/`:
  - `Sheet.jsx` (painel de baixo), `Dialog.jsx`, `ItemActions.jsx` (menu Editar/Excluir);
  - `MoneyInput.jsx`, `Field.jsx` (rótulo + erro);
  - `States.jsx` (carregando, vazio, erro, sem internet);
  - `useDraft.js`, `useOnline.js`, `useUndoDelete.js`
- `web/src/lib/money.js` (valor no padrão brasileiro), `web/src/lib/fixedPeriods.js` (vale no mês?)

**Front-end: alterados**
- `Dashboard.jsx` é substituído pelo `AppShell`. O arquivo antigo sai no fim da etapa 1.
- `useToast.jsx` ganha ações e duração.
- `useMonthData.js` e `useDriverData.js` deixam de depender do mês do topo.
- `carState.js` muda o texto (9a).
- `uberGoal.js` passa a considerar contas pagas e o período de validade (9b, 9c).
- `driver.js`, `CategoryPanel`, `SummaryCards`, `Reports`, `ReservesTab` trocam `f.active` por "vale neste mês" (9c).
- Os componentes atuais (`Charts`, `DriverStats`, `SimulatorTab`, `PushSettings`, `CarSvg`, `WeeklySummary`, `BillsTab`, `ReservesTab`) são **reaproveitados e quebrados em partes**, não reescritos do zero.
- `styles.css`: novas variáveis (espaços, fontes, alturas de toque), barra inferior, painel, tabela→cards, foco visível. A paleta é mantida.

**Servidor**
- `db/schema.sql` (seção 4).
- `routes/uber.js`: novo `PUT /uber/days/:id` (9d) e checagem de dia já lançado.
- Nova rota `routes/bills.js`: marcar e desmarcar como paga (9b).
- `routes/entries.js` e `validation.js`: campos de validade dos fixos (9c).
- `routes/settings.js`: indicador de primeiro acesso concluído.
- `goalData.js` e `notifier.js`: contas pagas e validade nos avisos, e os links novos.
- `scripts/import-supabase.js`: os fixos importados entram como "a confirmar desde quando valem" (9c).

**Outros:** `README.md`, `docs/UX-atual.md`. O `sw.js` não muda (só repassa o link).

## 4. Mudanças no banco (todas aditivas, nada é apagado)

| Mudança | Para quê |
|---|---|
| `fixed_expenses` e `fixed_incomes`: + `valid_from date` (1º dia do mês, nulo = "a confirmar") e + `valid_until date` (último mês que conta, nulo = segue valendo) | 9c |
| Nova tabela `bill_payments` (id, user_id, fixed_expense_id → apaga junto, due_date, amount, paid_at), única por (conta, vencimento) | 9b |
| `driver_settings`: + `onboarding_done boolean` (padrão falso; vira verdadeiro para quem já tem lançamentos) | Primeiro acesso |

A coluna `active` continua existindo e é mantida em sincronia (ativa = sem `valid_until`), para nada antigo quebrar. A migração é aplicada com `npm run db:migrate` e pode rodar várias vezes.

## 5. Decisões que tomei (diga se discorda)

1. **Primeiro acesso.** Aparece para quem ainda não concluiu e não tem lançamentos.
   - "Sem dados suficientes" = nenhum dia da Uber nos últimos 30 dias **e** nenhuma referência de faturamento preenchida.
   - Nesse caso o Início mostra "Complete seus dados para calcular a meta" com um botão, em vez de uma meta inventada.
2. **"6 categorias mais usadas"**: calculadas pelos lançamentos dos últimos 30 dias. Sem histórico, uso uma lista padrão (Combustível, Alimentação, Manutenção, Mercado, Contas, Outros / Uber, Outros ganhos…).
3. **"Adicionar mais detalhes"** (horas e km sem passageiro): o app lembra no aparelho se a pessoa costuma deixar aberto.
4. **Dia já lançado.** Ao escolher uma data que já tem "Dia na Uber", o formulário avisa e troca para modo edição. Não cria um segundo registro.
5. **Contas com vencimento já passado e não marcadas** continuam sendo tratadas como pagas, como hoje. Assim a meta não muda para ninguém. Um status "Atrasada" pode vir depois, se você quiser.

## 6. Riscos

1. **Refatoração grande da tela principal.** Muita coisa muda de lugar, e algo pode deixar de funcionar no caminho. Como mitigar:
   - entregar por etapas, sem apagar componentes antes de a etapa terminar;
   - reaproveitar as funções de cálculo como estão;
   - ao fim de cada etapa, rodar no navegador automático todas as telas e ações (como no último teste), nos tamanhos 360, 390, 768 e 1280 px.
2. **Metas iguais.** Vou gravar os valores das metas de um cenário de teste **antes** de começar e conferir que continuam idênticos depois de cada etapa. As únicas diferenças aceitas são as aprovadas na seção 8.
3. **iPhone.** Teclado aberto + painel de baixo + barra fixa + área segura têm comportamentos próprios no Safari. Consigo simular tamanhos de tela no Chrome, mas **não tenho um iPhone ou Android de verdade**. Essa parte precisa de um teste seu no aparelho.
4. **Instalado como app (PWA).** O "Voltar" do Android só funciona bem com o histórico montado como descrito. Sem isso o app fecharia. Também precisa ser testado no aparelho.
5. **Desfazer exclusão.** Se o app for fechado à força nos 8 s, a exclusão não acontece e o item reaparece. Prefiro esse lado do erro a perder um dado.
6. **Rascunho sem internet.** O app guarda e avisa, mas não envia sozinho quando a internet volta. É de propósito, para não duplicar. A pessoa toca em Salvar de novo.
7. **Duas cópias de dados (mês atual + mês em Resultados).** Fazem um pouco mais de requisições quando a pessoa olha um mês passado. O impacto é pequeno.
8. **Dados antigos do Supabase (se importados depois).** Os dias da Uber do app antigo não têm km e horas. Eles aparecem como "Dia na Uber" agrupando ganho e combustível pela data, e ao editar passam a ter o registro completo. Os fixos importados ficam "a confirmar" (9c).

## 7. Etapas (como no briefing)

1. Navegação, Início e Lançar, incluindo 9a e a base de dados/rotas. Se aprovado, o 9d já entra aqui, porque o "Editar dia de hoje" do Início depende dele.
2. Resultados (Resumo, Lançamentos com edição do dia, Gráficos).
3. Contas (A vencer com "Marcar como paga" — 9b; Fixos com "válido desde" — 9c; Reservas).
4. Mais, primeiro acesso, estados (carregando, vazio, erro, sem internet), acessibilidade e acabamento.

Ao fim de cada etapa: o que mudou, como testar, e eu espero a sua confirmação.

---

## 8. Correções que mudam regras ou dados — seção 9 do briefing (aprovação separada)

### 9a. Texto de "meta batida"
- **Hoje:** "Sobraram R$ 110,12 de lucro". Esse valor é faturamento − meta, não lucro.
- **Novo:** "Meta batida! Você passou R$ 110,12 da meta", com o **lucro de hoje** numa linha separada (faturamento − combustível − manutenção dos km). Vale também para o aviso depois de salvar.
- **Impacto:** só texto. Nenhum cálculo muda.

### 9b. Marcar conta como paga
- Cada pagamento é guardado por conta e por vencimento (ex.: Aluguel de 24/12). O próximo vencimento (24/01) continua normal.
- **Uma conta paga antes do vencimento:**
  - sai dos avisos, das notificações e do "a vencer";
  - passa a ser descontada do **saldo disponível** a partir do dia do pagamento;
  - continua contando como gasto do mês, só uma vez, porque deixa de ser "a vencer" e passa a ser "já pago", nunca as duas coisas.
- **Impacto na meta:** a soma não muda, só o momento. O dinheiro sai do saldo agora em vez de na data do vencimento. Se a conta estava puxando a meta, outra data pode passar a puxar. Os totais do mês, os cards e os relatórios não mudam.
- **Desfazer:** desmarcar volta tudo ao que era.

### 9c. "Válido desde" nos fixos
- Cada gasto ou ganho fixo passa a ter o mês em que começa a valer e, quando desativado, o último mês que conta.
- **Desativar** guarda até quando valeu. Os meses passados continuam com ele, e os seguintes não. A regra:
  - se o dia do vencimento deste mês já passou, ele ainda conta neste mês;
  - se ainda não passou, conta até o mês anterior.
- **Reativar depois de uma pausa** cria um novo período a partir do mês atual. O antigo fica em "Encerrados", para os meses da pausa não voltarem a contar.
- **Impacto:**
  - os relatórios e os meses passados deixam de mostrar contas que ainda não existiam (corrige o "−R$ 2.100 em julho");
  - no mês atual nada muda, porque toda conta ativa vale no mês atual;
  - a meta não muda.
- **Registros antigos** (hoje são 0; seriam os importados do Supabase): ficam "a confirmar". Em Contas › Fixos aparece "Desde quando esta conta vale?" com a sugestão do mês em que foi cadastrada, para você confirmar ou trocar. Até confirmar, continuam contando como hoje.

### 9d. Editar o dia na Uber
- Novo `PUT /uber/days/:id` numa transação só: atualiza ganho (valor e data), combustível (cria, altera ou remove se zerar), km e horas.
- Nada é duplicado. Excluir continua apagando tudo daquele dia.
- **Impacto:** nenhum nos cálculos. É só uma forma nova de corrigir dados.
