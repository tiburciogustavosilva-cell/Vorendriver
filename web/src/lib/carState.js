import { fmt, sum, toISODate } from './format.js';
import { addDays, countWorkDays, isDayOff, isFuel, isUber, maintenanceRatePerKm, WEEKDAYS } from './driver.js';

// Cores e acessórios do carrinho, liberados pela maior sequência de dias com lançamento
export const CAR_COLORS = [
  { id: 'azul', label: 'Azul', hex: '#2f6fed', tier: 0 },
  { id: 'verde', label: 'Verde', hex: '#13b39a', tier: 7 },
  { id: 'laranja', label: 'Laranja', hex: '#f47230', tier: 15 },
  { id: 'roxo', label: 'Roxo', hex: '#8b5cf6', tier: 30 },
  { id: 'dourado', label: 'Dourado', hex: '#e0a815', tier: 60 },
];
export const CAR_ACCESSORIES = [
  { id: 'nenhum', label: 'Nenhum', tier: 0 },
  { id: 'bone', label: 'Boné', tier: 7 },
  { id: 'oculos', label: 'Óculos escuros', tier: 15 },
  { id: 'antena', label: 'Antena com estrela', tier: 30 },
  { id: 'coroa', label: 'Coroa', tier: 60 },
];

const shortDate = (d) => `${WEEKDAYS[d.getDay()].toLowerCase()}, ${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}`;

// Lucro do dia: faturamento na Uber − combustível − reserva de manutenção dos km de hoje
export function todayProfit({ data, monthLogs, maintItems }) {
  const todayIso = toISODate(new Date());
  const revenue = sum(data.income.filter((e) => isUber(e) && e.received_on === todayIso));
  const fuel = sum(data.daily.filter((e) => isFuel(e) && e.spent_on === todayIso));
  const km = monthLogs.filter((l) => l.date === todayIso).reduce((a, l) => a + Number(l.km_total || 0), 0);
  return { revenue, fuel, maintenance: km * maintenanceRatePerKm(maintItems), profit: revenue - fuel - km * maintenanceRatePerKm(maintItems) };
}

// Sem nada lançado hoje, os 2 últimos dias de trabalho (sem contar folgas) também ficaram sem lançamento?
function missedTwoWorkDays({ data, recent, daysOff, hasHistory, now }) {
  if (!hasHistory) return false;
  const dates = new Set([
    ...data.income.map((e) => e.received_on),
    ...data.daily.map((e) => e.spent_on),
    ...recent.incomes.map((e) => e.received_on),
    ...recent.daily.map((e) => e.spent_on),
  ]);
  if (dates.has(toISODate(now))) return false; // já lançou hoje: está na ativa
  const today = now;
  const checked = [];
  for (let i = 1; i <= 14 && checked.length < 2; i++) {
    const d = addDays(today, -i);
    if (!isDayOff(d, daysOff)) checked.push(toISODate(d));
  }
  return checked.length === 2 && checked.every((iso) => !dates.has(iso));
}

/**
 * Estado do carrinho (só para o mês atual):
 *  - descansando: hoje é folga (sem cobrança, sem valores)
 *  - feliz: meta do dia batida
 *  - cansado: dia encerrado sem bater a meta, ou 2 dias de trabalho sem lançamento
 *  - médio: meta em andamento
 * why é o motivo mostrado na legenda do veículo.
 * As mensagens usam os valores reais e nunca culpam o motorista.
 */
export function computeCarState({ goal, data, recent, monthLogs, maintItems, hasHistory, now = new Date() }) {
  const todayIso = toISODate(now);
  const meta = goal.meta;
  const revenue = goal.todayRevenue;
  const profit = todayProfit({ data, monthLogs, maintItems });

  if (goal.todayOff)
    return {
      state: 'resting',
      why: goal.todaySkipped ? 'hoje sem rodar' : 'hoje é folga',
      message: goal.todaySkipped
        ? 'Dia sem rodar anotado. A meta volta no próximo dia de trabalho.'
        : 'Hoje é folga. Aproveite para descansar: a meta volta no próximo dia de trabalho.',
      sub: `Próximo dia de trabalho: ${shortDate(goal.nextDay)}.`,
      profit,
    };

  if (revenue > 0 && revenue >= meta - 0.005)
    return {
      state: 'happy',
      why: 'meta de hoje batida',
      // "Passou da meta" é faturamento − meta; o lucro do dia vem separado (faturamento − combustível − manutenção)
      message: `Meta batida! Você passou ${fmt(revenue - meta)} da meta.`,
      sub: `Lucro de hoje: ${fmt(profit.profit)}. O que passou da meta já reduz a de amanhã.`,
      profit,
    };

  const hasLogToday = monthLogs.some((l) => l.date === todayIso);
  const dayEnded = (hasLogToday && now.getHours() >= 18) || now.getHours() >= 22;
  const missed = missedTwoWorkDays({ data, recent, daysOff: goal.daysOff, hasHistory, now });

  if (dayEnded || missed) {
    // Data de recuperação: o vencimento que puxa a meta (ou o fim dos próximos 30 dias)
    const tomorrow = addDays(goal.today, 1);
    const target = goal.binding && countWorkDays(tomorrow, goal.binding.date, goal.daysOff) > 0
      ? goal.binding.date
      : addDays(goal.today, 29);
    const workDays = Math.max(1, countWorkDays(tomorrow, target, goal.daysOff));
    const perDay = dayEnded ? Math.max(0, meta - revenue) / workDays : Math.max(0, meta - goal.pace.revenuePerDay);
    return {
      state: 'tired',
      why: dayEnded ? 'meta não batida' : '2 dias sem lançar',
      message:
        perDay > 0.5
          ? `Dia fraco acontece. Com + ${fmt(perDay)} por dia, você recupera até ${shortDate(target)}.`
          : `Dia fraco acontece. No seu ritmo normal, você recupera até ${shortDate(target)}.`,
      sub: missed && !dayEnded ? 'Rodou e não lançou? Dá para lançar com até 2 dias de atraso.' : 'Amanhã é um novo dia.',
      profit,
    };
  }

  return {
    state: 'medium',
    why: 'rumo à meta',
    message: `Faltam ${fmt(meta - revenue)} para hoje.`,
    sub: revenue > 0 ? `Já faturou ${fmt(revenue)} de ${fmt(meta)}.` : `Meta de hoje: ${fmt(meta)}.`,
    profit,
  };
}
