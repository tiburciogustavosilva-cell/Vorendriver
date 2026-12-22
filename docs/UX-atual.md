# UX atual do sistema — Controle Financeiro para motorista de app

> Documento para revisão de UX. Descreve **como o sistema é hoje**: telas, botões, o que cada parte informa e os pontos fracos que já percebemos. Os valores em R$ dos exemplos vêm de uma conta de teste.

---

## 1. Contexto

**O que é:** um app web de finanças pessoais voltado para **motoristas de aplicativo (Uber)**. Ele junta duas coisas:
1. Controle financeiro comum: gastos e ganhos do dia, contas fixas, ganhos fixos e relatórios.
2. Ferramentas do motorista: meta diária dinâmica, lucro real por km e por hora, reserva de manutenção, reservas pessoais, simulador, calendário de contas, carrinho motivacional, sequência de dias e notificações push.

**Quem usa:** motorista de app, geralmente **pelo celular**, no fim do dia ou entre corridas. Quer saber três coisas rápido:
- quanto precisa fazer hoje;
- se as contas vão fechar;
- quanto lucrou de verdade.

**Tom obrigatório:** português do Brasil, simples, **sem frases que culpem o motorista** ("Dia fraco acontece…"). As notificações push **não mostram valores em R$**.

**Tecnologia (limites para as propostas):**
- React 19 + Vite, **CSS puro** num arquivo só (sem biblioteca de componentes), ícones feitos com **emojis**.
- PWA: tem manifest e service worker, e pode ser instalado na Tela de Início.
- API Node/Express com Postgres.
- Os gráficos são SVG feitos à mão.
- Tudo é recalculado no navegador a partir dos lançamentos. Não há tela de onboarding.

---

## 2. Estrutura geral da tela (depois do login)

```
┌──────────────────────────────────────────────────────────────┐
│ Barra do topo: 💰 Controle Financeiro  ‹ Dezembro de 2026 ›  e-mail  [Sair] │
├──────────────────────────────────────────────────────────────┤
│ PAINEL INICIAL (carrinho) — só no mês atual                   │
├──────────────────────────────────────────────────────────────┤
│ 6 CARDS DE RESUMO DO MÊS                                      │
├───────────────────────────────────────────┬──────────────────┤
│ PAINEL COM 9 ABAS                          │ "Por categoria"  │
│ 🚗 Uber | 📅 Contas | 🐷 Reservas |        │ (lateral)        │
│ 🧮 Simulador | Gastos do dia | Gastos fixos│                  │
│ | Ganhos | Ganhos fixos | 📊 Relatórios    │                  │
└───────────────────────────────────────────┴──────────────────┘
```

- **Até 860 px:** a coluna lateral desce para baixo das abas, os cards ficam em 2 colunas e o e-mail some do topo.
- **Até 600 px:** a fonte cai para 14 px e o topo vira 2 linhas (marca + Sair na primeira, mês na segunda).
- **Até 560 px:** o carrinho fica em cima do texto, tudo centralizado.
- A aba que abre por padrão é **🚗 Uber**.
- Um link de notificação pode abrir direto numa aba (`/?tab=bills`, `/?tab=uber&view=semana`).

---

## 3. Login / cadastro

- Título "💰 Controle Financeiro", com o subtítulo "Entre para acessar seus gastos" ou "Crie sua conta para começar".
- Campos: **E-mail** e **Senha** (mínimo de 6 caracteres).
- Botão principal: **Entrar** ou **Criar conta**. O link "Não tem conta? Criar conta" / "Já tem conta? Entrar" alterna os dois modos.
- Ao criar a conta, a pessoa já entra no app.
- Erros: "E-mail ou senha incorretos.", "Este e-mail já está cadastrado. Faça login."
- A sessão dura 7 dias.

---

## 4. Barra do topo

| Elemento | O que faz |
|---|---|
| 💰 Controle Financeiro | Só a marca, não é clicável |
| **‹** / **›** | Mês anterior / próximo mês. Muda **tudo** o que aparece embaixo |
| "Dezembro de 2026" | Mês sendo visto |
| E-mail | Usuário logado (escondido em telas pequenas) |
| **Sair** | Encerra a sessão |

**Atenção:** a meta, o carrinho, as contas e as reservas só funcionam no **mês atual**. Num mês passado, a aba Uber mostra só "A meta diária é calculada só para o mês atual. Neste mês a Uber faturou R$ X em N dias".

---

## 5. Painel inicial (carrinho) — topo da tela, só no mês atual

### 5.1 Carrinho + mensagem
É um carrinho em SVG, com animação leve (parada se o aparelho pede menos movimento). A cor e o acessório são escolhidos pelo usuário. Ao lado ficam uma etiqueta colorida, uma mensagem grande e uma linha menor.

| Estado | Quando | Mensagem (exemplos reais) |
|---|---|---|
| **Feliz** | Faturou hoje ≥ meta | "Meta batida! Sobraram R$ 110,12 de lucro." / "Faturou R$ 260,00 hoje, com meta de R$ 149,88. O que passou da meta já reduz a de amanhã." |
| **Médio** | Dia em andamento | "Faltam R$ 149,88 para hoje." / "Meta de hoje: R$ 149,88." ou "Já faturou R$ X de R$ Y." |
| **Cansado** | Dia terminou abaixo da meta (depois das 18h com o dia lançado, ou depois das 22h), **ou** 2 dias de trabalho seguidos sem lançamento | "Dia fraco acontece. Com + R$ 24,00 por dia, você recupera até dom, 27/12." / "Amanhã é um novo dia." ou "Rodou e não lançou? Dá para lançar com até 2 dias de atraso." |
| **Descansando** | Hoje é folga | "Hoje é folga. Aproveite para descansar: a meta volta no próximo dia de trabalho." / "Próximo dia de trabalho: ter, 22/12." |

### 5.2 Sequência
- "🔥 **6** dias seguidos com lançamento · recorde 8".
- Um dia conta se algo foi lançado com aquela data em até 2 dias depois dela. As folgas não quebram a sequência.
- Se faltou lançar um dia que ainda está no prazo: "Faltou lançar 20/12? Dá tempo até 22/12 sem perder a sequência."

### 5.3 Avisos de conta (até 2)
- 🔴 "Nesse ritmo, vão faltar R$ 180,00 para o Aluguel do dia 27." ou 🟡 "Aluguel (R$ 1.500,00) vence em 3 dias."
- Link **Ver contas**, que leva à aba Contas.

### 5.4 Convite para ativar notificações
Só aparece **depois do primeiro lançamento**, se o aparelho pode receber notificações e ainda não foi ativado.
- Texto: "🔔 Quer ajuda para não esquecer? Avisamos quando uma conta estiver para vencer, lembramos de lançar o dia e contamos quando a meta for batida. No máximo 1 aviso por dia, sem valores na notificação."
- Botões: **Agora não** (esconde o convite para sempre neste navegador) e **Ativar avisos** (abre o quadro de Notificações).
- No iPhone fora da Tela de Início, mostra o passo a passo "Compartilhar → Adicionar à Tela de Início" (exige iOS 16.4+).

### 5.5 Três quadros recolhíveis (fechados por padrão)
**📊 Resumo da semana**
- Semana passada (seg a dom): "R$ 900,60 · lucro em 6 dias rodados".
- **Melhor dia**: "R$ 167,60 · seg, 14/12 · faturou R$ 229,00".
- **Comparado à semana anterior**: "-25% · − R$ 294,00 (antes: R$ 1.194,60)".
- "Esta semana até agora: R$ X de lucro em N dias."
- Nota: "Lucro aqui = faturamento na Uber − combustível − reserva de manutenção (sem contas fixas)."
- Abre sozinho quando a pessoa toca na notificação de resumo semanal.

**🎨 Personalizar o carrinho**
- "Sua maior sequência: 8 dias. Próxima recompensa com 15 dias seguidos."
- Cores: Azul (livre), Verde 🔒7, Laranja 🔒15, Roxo 🔒30, Dourado 🔒60.
- Acessórios: Nenhum, Boné 🔒7, Óculos escuros 🔒15, Antena com estrela 🔒30, Coroa 🔒60.
- Os itens bloqueados ficam desabilitados com o cadeado. Clicar num item liberado salva na hora.

**🔔 Notificações**
- Estado do aparelho:
  - **Ativar avisos neste aparelho**; quando ativo, "✓ Este aparelho recebe avisos." com **Enviar teste** e **Desativar neste aparelho**.
  - Se não der para ativar, aparece o motivo: falta HTTPS, notificações bloqueadas, navegador sem suporte ou iPhone fora da Tela de Início.
- Preferências:
  - ☑ Receber notificações (desmarcar desliga tudo);
  - **Horário** (padrão 20:00);
  - **Fuso horário** (12 opções brasileiras; padrão Brasília);
  - tipos: ☑ Conta vencendo (3 dias antes e no dia), ☑ Lembrete para lançar o dia, ☑ Meta do dia batida, ☑ Resumo da semana (segunda-feira);
  - **Folgas** Dom–Sáb ("As folgas são as mesmas usadas na meta").
- Regras mostradas na tela: "No máximo 1 aviso por dia, com prioridade para contas a vencer. Sem lembrete em folga ou se o dia já foi lançado. As notificações não mostram valores em R$."
- Botão **Salvar preferências**.

---

## 6. Cards do resumo do mês (6 cards, em qualquer mês)

| Card | Valor | Linha de apoio |
|---|---|---|
| Ganhos do mês | R$ 3.424,00 | "fixos R$ 300,00 + outros R$ 3.124,00" |
| Gastos fixos | R$ 2.400,00 | "2 contas ativas" |
| Gastos do dia a dia | R$ 835,00 | "14 lançamentos" |
| Total de gastos | R$ 3.235,00 | "fixos + dia a dia" |
| Saldo do mês | R$ 189,00 | "ganhos − gastos" (verde ou vermelho) |
| Gasto hoje | R$ 0,00 | "média de R$ 39,76 por dia" |

## 7. Coluna lateral: "Por categoria"
"Fixos ativos + gastos do dia a dia no mês". É uma lista de categorias com emoji, valor e % (ex.: 🏠 Moradia R$ 1.500,00 46,4%), cada uma com uma barra.

---

## 8. Abas

### 8.1 🚗 Uber (aba padrão; a mais longa)
De cima para baixo:

1. **Avisos de conta** (os mesmos do painel inicial, 🔴/🟡).
2. **Card da meta**:
   - "🎯 Meta de hoje (ideal) **R$ 149,88**".
   - Linha de apoio: "bruto na Uber, já com combustível e reservas · R$ 90,43 abaixo do seu ritmo dos últimos 30 dias".
   - **Três níveis** lado a lado, com ✓ quando batido:
     - Mínima R$ 102,46 "paga as contas";
     - Ideal R$ 149,88 "+ reservas";
     - Dos sonhos R$ 149,88 "cadastre um objetivo" (fica igual à ideal quando não há objetivo).
   - Barra de progresso: "Hoje: R$ 0,00 de R$ 149,88 · faltam R$ 149,88 para a ideal (R$ 102,46 para a mínima)".
   - 3 mini-indicadores: ⛽ Combustível/dia R$ 55,00 · 🔧 Reserva/dia R$ 6,40 · 🐷 Reservas/dia R$ 41,03.
   - Notas:
     - "O vencimento que puxa a meta é Parcela do carro (10/01, em 20 dias): faltam R$ 854,20 em 18 dias de trabalho."
     - "Próximo vencimento: Aluguel — R$ 1.500,00, dia 24."
     - "Dias de trabalho nos próximos 30 dias: 26 (folgas: Dom)."
   - Alertas possíveis:
     - meta acima do que a pessoa costuma faturar ("Se não der, foque na mínima…");
     - contas já cobertas ("A mínima é só o combustível…").
   - Quadro recolhível **Como a meta foi calculada**: explica a fórmula e mostra uma tabela com cada vencimento (contas + dia a dia previstos − ganhos fixos − saldo ÷ dias de trabalho). Depois, uma tabela linha a linha: saldo do mês até ontem, reservas, saldo disponível, gasto diário previsto, combustível, manutenção, cada reserva pessoal e cada nível. É **muito denso**.
3. **Formulário "Registrar dia na Uber"**:
   - Campos: Data (padrão hoje), Faturamento bruto (R$)\*, Combustível (R$) opcional, Km rodado no dia, Km sem passageiro, Horas trabalhadas.
   - Botão **Registrar dia**.
   - Explicação: o faturamento entra em "Ganhos" (Uber) e o combustível em "Gastos do dia" (Combustível).
   - Validações: faturamento obrigatório, km sem passageiro ≤ km rodado, horas de 0 a 24.
   - Depois de salvar aparece um toast de 6 s: "✅ Salvo! Lucro de hoje: R$ 193,20 · meta batida! Sobraram R$ 110,12." (ou "faltam R$ X para a meta", ou "hoje é folga, sem meta").
4. **📈 Desempenho no mês** (6 indicadores):
   - Ganho por km R$ 1,50 (2.080 km rodados);
   - Custo por km R$ 0,84 (combustível, manutenção, carro);
   - Lucro por km R$ 0,66;
   - Ganho por hora R$ 30,04 (104 h);
   - Lucro por hora R$ 13,24;
   - Km sem passageiro 22%.
5. **💵 Lucro real do mês** (recolhível, aberto):
   - Faturamento − Combustível − Reserva de manutenção (km × R$/km) − Depreciação (proporcional aos dias) − Parcela/aluguel/seguro (categoria Veículo, proporcional) = **Lucro real R$ 1.377,41**.
   - Linha: "Reserva de manutenção no mês: separado R$ 83,20, gasto em 'Manutenção' R$ 0,00, saldo R$ 83,20."
6. **🗓️ Dias rodados (13)** (recolhível):
   - Tabela com Dia, Faturou, Km, Sem pass., Horas, R$/km, R$/h e 🗑️.
   - O 🗑️ pede confirmação e apaga o ganho e o combustível daquele dia.
   - **Não dá para editar um dia rodado**, só excluir.
7. **⚙️ Configurações do motorista (folgas, carro, manutenção)** (recolhível, no fim da aba):
   - 📅 **Folgas**: Dom–Sáb ("A meta divide o valor só pelos dias de trabalho"). Pelo menos 1 dia de trabalho é obrigatório.
   - 🚙 **Carro**: Valor do carro, Depreciação (% ao ano). Mostra "Depreciação: R$ 500,00 por mês" e orienta a cadastrar a parcela, o aluguel ou o seguro em Gastos fixos com a categoria "Veículo".
   - 📊 **Sua referência** (usada enquanto não há dados): Faturamento por dia, Gasolina por dia, Km por dia.
   - Botão **Salvar configurações**.
   - 🔧 **Reserva de manutenção por km**:
     - tabela Item / Custo / Dura / Por km / 🗑️;
     - formulário para adicionar um item (Item, Custo, Dura km), com o botão **Adicionar**;
     - explicação com o exemplo dos pneus (R$ 1.600 / 40.000 km = R$ 0,04/km).

### 8.2 📅 Contas (calendário dos próximos 30 dias)
- A aba mostra um contador vermelho com o número de alertas graves.
- 3 cards:
  - "Contas nos próximos 30 dias R$ 2.400,00 · 2 vencimentos";
  - "Ganhos fixos a receber R$ 300,00 · no mesmo período";
  - "Nesse ritmo, vai faltar R$ 0,00 · ritmo: R$ 178,91 líquidos por dia rodado".
- Avisos 🔴/🟡.
- **Agenda** agrupada por data ("Qui, 24 De Dezembro · Em 3 Dias"; mostra "· Folga" quando é folga). Em cada item:
  - emoji da categoria, nome e valor;
  - situação: "coberta no ritmo atual · 4 dias de trabalho até lá", "a receber" ou o valor que falta.
- Nota explicando a projeção. As contas sem dia de vencimento não aparecem.
- **É só leitura. Não existe "marcar como paga".**

### 8.3 🐷 Reservas (reservas pessoais)
- 3 cards:
  - "Total guardado R$ 0,00 em 2 reservas";
  - "Na meta ideal R$ 41,03/dia" (emergência, férias, IPVA, seguro, impostos);
  - "Na meta dos sonhos R$ 0,00/dia" (objetivos · R$/mês no total).
- **Formulário Nova reserva**:
  - Tipo: 🆘 Reserva de emergência, 🏖️ Férias, 📄 IPVA, 🛡️ Seguro do carro, 🧾 Impostos/INSS, ✨ Objetivo, 📦 Outra reserva;
  - Nome; **Juntar (R$)** + **Até** (data) **ou** **Guardar por mês (R$)**;
  - dica por tipo (ex.: emergência sugere 6 meses de gastos = R$ 17.485,71);
  - botão **Criar reserva**.
- **Card de cada reserva**:
  - ícone, nome, "Guardado R$ 0,00 de R$ 2.600,00";
  - ✏️ (editar, preenche o formulário) e 🗑️ (excluir, com confirmação que avisa que o histórico também é apagado);
  - plano: "Faltam R$ 2.600,00 até 21/03/2027 (78 dias de trabalho) = R$ 33,33 por dia";
  - campo de valor com os botões **Guardar** e **Usar**.
- Nota: o valor por dia entra na meta ideal (os objetivos, na dos sonhos). O que é guardado sai do saldo disponível para as contas.

### 8.4 🧮 Simulador (nada é salvo, exceto preços e consumo)
**🔮 E se...?**
- Atalhos: **Gasolina +10%**, **Gasolina +20%**, **Folgar domingo**, **Voltar ao atual**.
- Campo "Combustível sobe (%)" e folgas Dom–Sáb da simulação.
- Tabela Hoje × Simulado × Diferença com: metas mínima, ideal e dos sonhos, combustível por dia, dias de trabalho em 30 dias, líquido em 30 dias e falta prevista nas contas.

**⛽ Etanol ou gasolina?**
- Explica custo/km = preço ÷ km/l e como medir o consumo.
- Campos: Gasolina R$/l, Consumo gasolina km/l, Etanol R$/l, Consumo etanol km/l, "Qual você usa hoje?" (select).
- Mostra o consumo real calculado pelos lançamentos e o resultado da comparação.
- Botão **Salvar preços e consumo**.

**🚗 Alugar ou financiar?**
- Alugar: Aluguel por semana, ☑ inclui manutenção, ☑ inclui seguro.
- Financiar: Preço, Entrada, Prazo, Juros % a.m., Seguro/ano, IPVA %, Desvalorização % a.a., Rendimento da entrada % a.m.
- Tabela comparativa "Em 48 meses": parcela, sai do bolso por mês, entrada + rendimento perdido, revenda, custo total e custo real por mês.
- Conclusão: "Financiar sai mais barato: R$ 54.333,44 a menos em 48 meses (R$ 1.131,95/mês, cerca de R$ 43,54 por dia de trabalho na meta)."
- Os valores ficam guardados no navegador.

### 8.5 Gastos do dia
- Formulário: Descrição, Valor (R$), Categoria, Data, botão **Adicionar gasto**.
- Categorias: 🍽️ Alimentação, 🛒 Mercado, ⛽ Combustível, 🚗 Transporte, 🚙 Veículo, 🔧 Manutenção, 🏠 Moradia, 💡 Contas, 💊 Saúde, 📚 Educação, 🎉 Lazer, 📺 Assinaturas, 🛍️ Compras, 📦 Outros.
- Lista agrupada por dia: cabeçalho "Sábado, 19 De Dezembro" + total do dia. Em cada item: emoji, descrição, categoria, valor, ✏️ e 🗑️.
  - ✏️ preenche o formulário: o botão vira **Salvar alterações** e aparece **Cancelar**.
  - 🗑️ pede confirmação.
- O combustível registrado na aba Uber também aparece aqui ("Combustível Uber").

### 8.6 Gastos fixos
- Formulário: Descrição, Valor, Categoria, **Dia do vencimento**, botão **Adicionar gasto fixo**.
- Nota: "Gastos fixos ativos entram no total de todos os meses. Desative um gasto para ele parar de contar."
- Lista com emoji, nome, "Moradia · vence dia 24", valor, **interruptor ativo/inativo**, ✏️ e 🗑️.

### 8.7 Ganhos
Igual a Gastos do dia, mas para entradas.
- Categorias: 🚘 Uber, 💼 Salário, 🧑‍💻 Freelance, 🏷️ Vendas, 📈 Investimentos, ↩️ Reembolso, 🎁 Presente, 💵 Outros ganhos.
- Os dias registrados na aba Uber aparecem aqui como "Uber".

### 8.8 Ganhos fixos
Igual a Gastos fixos, mas com "Dia do recebimento" (ex.: "Outros · recebe dia 5").

### 8.9 📊 Relatórios (4 gráficos SVG com tooltip; cada um tem "Ver tabela")
1. **Ganhos x gastos**: barras dos últimos 6 meses ("fixos ativos contam em todos os meses").
2. **Saldo por mês**: barras positivas/negativas (Sobrou/Faltou).
3. **Gastos por categoria**: rosca do mês com o total no centro e a legenda com %.
4. **Gastos do dia a dia por dia**: barras do mês, sem os fixos.
5. **Faturamento na Uber por dia**: barras do mês, com a linha de média ("média R$ 240,31/dia rodado").

---

## 9. Fora do app: notificações push
- No máximo 1 por dia, no horário escolhido.
- Prioridade: conta vencendo (3 dias antes / no dia) > lembrete de lançar > meta batida > resumo semanal.
- Textos (sem R$):

  | Tipo | Título | Texto |
  |---|---|---|
  | Conta | "📅 Conta vencendo" | "Aluguel vence em 3 dias. Toque para ver se o seu ritmo cobre." |
  | Lembrete | "🚗 Como foi o dia?" | "Lance os ganhos e gastos de hoje. Leva menos de um minuto e mantém a sua sequência." |
  | Meta | "🎉 Meta de hoje batida!" | "Toque para ver quanto sobrou e como fica o resto da semana." |
  | Resumo | "📊 Seu resumo da semana chegou" | "Veja o lucro da semana passada, o melhor dia e a comparação com a anterior." |

- Tocar abre o app na tela certa: Contas, Uber ou o resumo da semana aberto.

## 10. Feedback ao usuário
- **Toasts** (3 s; 6 s no aviso de lucro), verdes ou vermelhos, para salvar, excluir e erros de validação. Exemplos: "Dia registrado!", "Configurações salvas!", "R$ 200,00 guardados em IPVA.", "Informe uma descrição.", "Deixe pelo menos um dia de trabalho na semana."
- **Confirmações nativas do navegador** (`confirm`) para toda exclusão.
- **Erro de tela:** se uma parte quebrar, aparece "⚠️ Algo deu errado nesta parte da tela" com **Tentar de novo**, e o resto continua funcionando.
- Não há estados de carregamento visíveis (skeleton/spinner). As partes só aparecem quando os dados chegam.

## 11. Visual atual
- Fundo `#f4f6fb`, cartões brancos com borda `#e3e7f0`, raio de 14 px e sombra suave.
- Texto `#1c2333`, texto secundário `#6b7489`.
- Cores: primária azul `#2f6fed`, perigo `#d64545`, sucesso `#1f9d61`.
- Fonte do sistema (system-ui).
- Ícones são emojis. Os botões de ação dos itens são só ✏️ e 🗑️, com `title`, sem texto.
- Abas em linha, que quebram em várias linhas no celular.
- Seções recolhíveis usam `<details>`.

---

## 12. Problemas de UX que já percebemos (para atacar)
1. **Excesso de abas (9)** misturando dois produtos: o financeiro pessoal genérico e o do motorista. No celular as abas quebram em várias linhas.
2. **A aba Uber é longa demais**: meta, cálculo, formulário, desempenho, lucro real, tabela de dias e configurações, tudo empilhado. As **configurações ficam escondidas no fim**.
3. **O registro do dia (a ação mais frequente)** fica no meio da aba Uber, abaixo do card da meta. Não há botão rápido "Lançar hoje" no painel inicial.
4. **Informação repetida**: os avisos de conta aparecem no painel inicial, no topo da aba Uber e na aba Contas. A meta aparece no carrinho e no card da meta.
5. **"Como a meta foi calculada"** é uma tabela técnica difícil para o público.
6. **Três níveis de meta** (mínima/ideal/sonhos) podem confundir. Sem objetivo cadastrado, "Dos sonhos" fica igual à ideal e só diz "cadastre um objetivo".
7. **Lançamentos da Uber duplicados visualmente**: o dia aparece em "Gastos do dia" (combustível) e em "Ganhos" (Uber) como itens soltos. Na tabela "Dias rodados" só dá para excluir, **não editar**.
8. **Relatórios enganosos para conta nova**: os gastos fixos contam em todos os meses passados. Quem cadastrou o aluguel em dezembro vê "−R$ 2.100" em julho–novembro.
9. **Sem "marcar conta como paga"**: o aviso de vencimento continua mesmo depois de pagar.
10. **Sem onboarding**: a pessoa nova cai num painel com metas calculadas sobre dados vazios ("🔥 0 dias seguidos").
11. **Botões só com emoji** (✏️ 🗑️) e confirmações nativas (`confirm`). Isso é pobre em acessibilidade e destoa do visual.
12. **Mês navegável x meta só do mês atual**: ao voltar um mês, o carrinho, as contas e a meta somem sem muita explicação.
13. **Tabelas largas** (dias rodados, simulador, cálculo da meta) no celular.
14. **Sem estados de carregamento nem estados vazios** bem desenhados.
15. **Configuração de folgas aparece em dois lugares** (Configurações do motorista e Notificações), apesar de ser a mesma informação.

## 13. Restrições para qualquer proposta
- Manter todas as regras de cálculo. A proposta é de **organização, linguagem e visual**, não de matemática.
- Português do Brasil, linguagem de motorista, **sem tom de culpa**.
- Notificações **sem R$**, no máximo 1 por dia.
- O app é usado principalmente **no celular**, muitas vezes com pressa e uma mão só.
- Continuar em React + CSS puro. Bibliotecas novas só se trouxerem um ganho claro.
