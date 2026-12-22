# UX atual do Voren Driver

> Como o app é hoje: telas, painéis e regras de aparência. O caminho até aqui está em [plano-ux.md](plano-ux.md). A descrição do app antigo, com 9 abas, está no histórico do git deste arquivo.

## 1. Para quem

App web de finanças para **motorista de aplicativo** e **motoboy**, usado quase sempre no celular, no fim do dia ou entre corridas. Responde a três perguntas:

- Quanto preciso fazer hoje?
- As contas vão fechar?
- Quanto lucrei de verdade?

Regras de linguagem: português do Brasil, simples, sem frases que culpem a pessoa ("Dia fraco acontece..."). As notificações nunca mostram valores em R$. Os textos mudam com a profissão (`web/src/lib/words.js`).

## 2. Navegação

- **Celular:** barra inferior com Início, Resultados, **Lançar**, Contas e Mais.
- **Computador (860 px ou mais):** o mesmo menu fica na lateral.
- A tela fica no endereço (`?tela=…&parte=…&item=…`). Cada tela ou painel aberto é um passo no histórico, então o **Voltar do celular fecha o painel** antes de sair da tela.
- Os links antigos (`?tab=…`) das notificações continuam funcionando.

## 3. Telas

### Entrada
Login e cadastro com o Vorn. No computador, a tela é dividida em duas. Depois do cadastro vem a escolha da profissão.

### Início
1. **Cena do veículo** (carrinho ou moto), que muda com o dia: feliz, animado, cansado ou descansando. A legenda logo abaixo diz o humor e o motivo (textos em `lib/words.js` e `lib/carState.js`).
2. **Mensagem do dia**, valor feito hoje e a **barra-estrada** até a meta ideal, com um marco na meta mínima.
3. Botão **Lançar meu dia**.
4. "Entender minha meta", recolhido.
5. Conta perto de vencer, lucro real do mês e sequência com a próxima recompensa. No computador, ficam na segunda coluna.

### Lançar (painel)
- **Meu dia:** data, faturamento, combustível e km. Horas e km sem passageiro (ou sem pedido) ficam recolhidos.
- **Gasto** e **Ganho:** valor primeiro, depois as 6 categorias mais usadas, data e descrição opcional.
- O que foi digitado fica guardado como rascunho. Depois de salvar, o aviso mostra o lucro e quanto falta, com **Desfazer**.

### Resultados
- **Período:** Este mês, 3 meses, Ano ou Personalizado (De/Até, no máximo 2 anos). Vale para as três partes. As setas andam para o período anterior ou seguinte.
- **Fixos no período:** no mês contam inteiros; em 3 meses e no ano, uma vez por mês até o mês atual; no personalizado, proporcionais aos dias. Fora do mês, nada conta antes de começarem os lançamentos.
- **Resumo:** saldo do período com ganhos e gastos, "Do faturamento ao lucro", "Quanto rende" (por km e por hora) e a semana passada.
- **Lançamentos:** uma lista só, por dia, com os filtros Todos, Dias rodados, Gastos e Ganhos. Tocar num item abre a edição. O ganho e o combustível de um dia rodado são **um item só**: editar ou excluir age no dia inteiro.
- **Gráficos:** ganhos x gastos, saldo por mês, gastos por categoria, gastos por dia e faturamento por dia. Todos têm "Ver em tabela".

### Contas
- **A vencer:** total dos próximos 30 dias, quanto vai faltar no ritmo atual e a agenda por data. É só leitura: não existe "marcar como paga".
- **Fixos:** gastos e ganhos fixos, com um interruptor em cada um. "Adicionar" e tocar no item abrem o painel.
- **Reservas:** total guardado e um card por reserva, com Guardar e Usar.

### Mais
- **Trabalho:** dias de trabalho e folgas, meu veículo e manutenção, simulador (E se...?, Combustível, Alugar ou financiar, um por vez).
- **App:** notificações, personalizar o veículo, conta e sair.

## 4. Aparência

Tudo parte das variáveis no topo de `web/src/styles.css`. O app tem só o tema claro.

| Item | Regra |
|---|---|
| Fundo e texto | Gelo `#eef2f8`, superfícies brancas, texto azul-noite `#0b1226` |
| Destaque | Um só: azul Voren `#2f6fe0`. Verde, âmbar e vermelho só indicam situação |
| Fonte | Geist Variable, servida pelo próprio app |
| Ícones | Phosphor, sempre por `web/src/nav/Icon.jsx`. Sem emojis |
| Cantos | Cards 20 px, campos e botões 12 px, pílula só em filtros e etiquetas |
| Hierarquia | Um número principal por tela, sem card dentro de card |
| Movimento | Só em resposta a uma ação ou mudança de estado. Respeita "reduzir movimento" |

**Cuidado:** os arquivos de `web/src/lib/` guardam só o **nome** do ícone, em texto. O servidor usa `lib/uberGoal.js`, então essa pasta não pode importar React nem Phosphor.

### Veículo
São imagens 3D empilhadas em `web/src/components/home/Vehicle.jsx`: rua, sombra, carroceria (uma por cor), rodas (tira de quadros do giro), rosto de LED (um por estado) e acessório. O movimento fica em `web/src/styles/vehicle.css`. São 4 estados, 5 cores e 5 opções de acessório. Os IDs ficam em `lib/carState.js`, estão salvos no banco e dão nome aos arquivos de `web/src/assets/veiculos`: não renomeie. Para mudar o desenho, veja `design/veiculos-3d/README.md`.

## 5. Estados e respostas

- **Carregando:** blocos no formato do conteúdo.
- **Vazio:** explica o que vai aparecer ali e traz o botão para começar.
- **Erro ao carregar um período:** mensagem com "Tentar de novo".
- **Excluir:** sempre pede confirmação, numa janela do próprio app (`ui/useConfirm.jsx`).
- **Erro numa parte da tela:** o resto continua funcionando.

## 6. Pontos em aberto

1. Não dá para marcar uma conta como paga, então o aviso continua mesmo depois do pagamento.
2. Os fixos ativos contam em todos os meses, inclusive nos anteriores ao cadastro. Em conta nova, os meses passados aparecem no vermelho.
3. Não há um passo a passo inicial depois da escolha da profissão.
