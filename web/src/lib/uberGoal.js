import { daysInMonth, fmt, sum, toISODate } from './format.js';
import {
  addDays, countWorkDays, diffDays, isDayOff, isFuel, isMaintenance, isUber, maintenanceRatePerKm, nextWorkDay, startOfDay,
} from './driver.js';
import { reservesPerDay } from './reserves.js';

export { isUber, isFuel, uberByDay } from './driver.js';

export const HORIZON_DAYS = 30; // a meta olha os vencimentos dos próximos 30 dias
export const MAINTENANCE_PCT = 0.05;
// Gasto avulso a partir deste valor, e 5x acima da mediana, é pontual e fica fora da média diária
const ONE_OFF_MIN = 200;
const ONE_OFF_FACTOR = 5;

// Próximas ocorrências de contas e ganhos fixos dentro do horizonte, a partir de hoje
export function upcomingOccurrences(data, today, horizon = HORIZON_DAYS) {
  const end = addDays(today, horizon - 1);
  const out = [];
  const add = (item, kind, day, includeToday) => {
    for (let off = 0; off <= 1; off++) {
      const y = today.getFullYear();
      const m = today.getMonth() + off;
      const date = new Date(y, m, Math.min(day, daysInMonth(y, m)));
      const ok = includeToday ? date >= today : date > today;
      if (ok && date <= end) out.push({ item, kind, date, iso: toISODate(date), amount: Number(item.amount), days: diffDays(today, date) });
    }
  };
  // Contas que vencem hoje ainda contam como "a vencer"; ganho fixo de hoje já está no saldo
  data.fixed.filter((f) => f.active && f.due_day).forEach((f) => add(f, 'expense', f.due_day, true));
  data.fixedIncome.filter((f) => f.active && f.receive_day).forEach((f) => add(f, 'income', f.receive_day, false));
  return out.sort((a, b) => a.date - b.date || (a.kind === b.kind ? b.amount - a.amount : a.kind === 'income' ? -1 : 1));
}

// Média de gastos variáveis por dia (sem combustível e manutenção, sem gastos pontuais), dos últimos 30 dias
function variableSpendPerDay(recentDaily, today) {
  const list = recentDaily.filter((e) => !isFuel(e) && !isMaintenance(e));
  if (!list.length) return { perDay: 0, oneOff: [], oneOffLimit: ONE_OFF_MIN, span: 0 };
  const sorted = list.map((e) => Number(e.amount)).sort((a, b) => a - b);
  const median = sorted[Math.floor((sorted.length - 1) / 2)];
  const oneOffLimit = Math.max(ONE_OFF_MIN, median * ONE_OFF_FACTOR);
  const oneOff = list.filter((e) => Number(e.amount) >= oneOffLimit);
  const regular = list.filter((e) => Number(e.amount) < oneOffLimit);
  const earliest = list.reduce((min, e) => (e.spent_on < min ? e.spent_on : min), list[0].spent_on);
  const [y, m, d] = earliest.split('-').map(Number);
  const span = Math.min(30, Math.max(7, diffDays(new Date(y, m - 1, d), today)));
  return { perDay: sum(regular) / span, oneOff, oneOffLimit, span };
}

// Ritmo recente (últimos 30 dias, sem hoje): faturamento, combustível e km por dia rodado
function recentPace(recent, settings, maintRate, fuelFactor, electric) {
  const uber = recent.incomes.filter(isUber);
  const byDay = new Map();
  uber.forEach((e) => byDay.set(e.received_on, (byDay.get(e.received_on) || 0) + Number(e.amount)));
  const daysWorked = byDay.size;
  // Trocou de veículo (combustão x elétrico)? Vale só o que veio depois do último gasto com a outra energia
  const energy = electric ? 'Recarga' : 'Combustível';
  const fuels = recent.daily.filter(isFuel);
  const since = fuels.reduce((max, e) => (e.category !== energy && e.spent_on > max ? e.spent_on : max), '');
  const fuelTotal = sum(fuels.filter((e) => e.spent_on > since));
  const fuelDays = [...byDay.keys()].filter((day) => day > since).length;
  const fuelFromData = Boolean(fuelDays && fuelTotal);
  const kmLogs = recent.logs.filter((l) => Number(l.km_total) > 0);

  const revenuePerDay = daysWorked ? sum(uber) / daysWorked : Number(settings.ref_revenue);
  const fuelPerDay = (fuelFromData ? fuelTotal / fuelDays : Number(settings[electric ? 'ref_charge' : 'ref_fuel']) || 0) * fuelFactor;
  const kmPerDay = kmLogs.length ? kmLogs.reduce((a, l) => a + Number(l.km_total), 0) / kmLogs.length : Number(settings.km_per_day);
  const maintPerDay = maintRate * kmPerDay;
  return {
    daysWorked,
    bestDay: daysWorked ? Math.max(...byDay.values()) : 0,
    revenuePerDay,
    fuelPerDay,
    fuelFromData,
    kmPerDay,
    kmFromData: kmLogs.length > 0,
    maintPerDay,
    netPerDay: revenuePerDay - fuelPerDay - maintPerDay,
    fromData: daysWorked > 0,
  };
}

/**
 * Meta dinâmica por vencimento.
 *
 * Para cada vencimento dos próximos 30 dias (e para o fim do horizonte):
 *   necessário = contas até a data + gastos variáveis previstos até a data − ganhos fixos até a data − saldo disponível
 *   por dia    = necessário ÷ dias de trabalho de hoje até a data (pulando folgas)
 * O maior "por dia" manda: o vencimento mais apertado define a meta, então uma conta de R$ 900 em 5 dias
 * pesa mais que uma em 25. Três níveis:
 *   mínima  = maior "por dia" + combustível (paga as contas e o dia a dia)
 *   ideal   = mínima + reserva de manutenção + reservas pessoais (emergência, férias, IPVA, seguro, impostos)
 *   sonhos  = ideal + objetivos (reservas do tipo "objetivo")
 * Tudo é calculado com o saldo do início de hoje: o que você fatura hoje mostra progresso e só muda a meta de amanhã.
 *
 * data: lançamentos do mês atual; recent: { logs, incomes, daily } dos últimos 30 dias (sem hoje);
 * monthLogs: dias rodados do mês atual; reserves: reservas pessoais (com saved); reserveMoves: movimentos do mês atual.
 * skipped: datas marcadas como "Não rodei", que contam como folga.
 * electric: veículo elétrico (o gasto com energia é a recarga).
 * fuelFactor (simulador): multiplica o combustível, ex.: 1.1 = gasolina 10% mais cara.
 */
export function computeDynamicGoal({ data, recent, monthLogs, settings, maintItems, reserves = [], reserveMoves = [], skipped = [], fuelFactor = 1, electric = false }) {
  const today = startOfDay(new Date());
  const todayIso = toISODate(today);
  const D = today.getDate();
  const daysOff = [...(settings.days_off || []), ...skipped];
  const maintRate = maintenanceRatePerKm(maintItems);

  // Saldo disponível no início de hoje (mês atual)
  const fixedExp = data.fixed.filter((f) => f.active);
  const fixedInc = data.fixedIncome.filter((f) => f.active);
  const incomesBefore = sum(data.income.filter((e) => e.received_on < todayIso));
  const fixedIncReceived = sum(fixedInc.filter((f) => !f.receive_day || f.receive_day <= D));
  const dailyBefore = sum(data.daily.filter((e) => e.spent_on < todayIso));
  const fixedPaid = sum(fixedExp.filter((f) => !f.due_day || f.due_day < D));
  const kmBefore = monthLogs.filter((l) => l.date < todayIso).reduce((a, l) => a + Number(l.km_total || 0), 0);
  const maintSpentBefore = sum(data.daily.filter((e) => isMaintenance(e) && e.spent_on < todayIso));
  const reserveHeld = Math.max(0, maintRate * kmBefore - maintSpentBefore);
  const balance = incomesBefore + fixedIncReceived - dailyBefore - fixedPaid;
  // Dinheiro guardado nas reservas pessoais neste mês (antes de hoje) não está disponível para as contas
  const personalHeld = sum(reserveMoves.filter((m) => m.moved_on < todayIso));
  const available = balance - reserveHeld - personalHeld;

  const variable = variableSpendPerDay(recent.daily, today);
  const pace = recentPace(recent, settings, maintRate, fuelFactor, electric);
  const occurrences = upcomingOccurrences(data, today);
  const noDueDay = fixedExp.filter((f) => !f.due_day);

  // Linhas por data de vencimento (contas do mesmo dia juntas) + fim do horizonte
  const horizonEnd = addDays(today, HORIZON_DAYS - 1);
  const deadlines = [];
  let billsCum = 0;
  let incomeCum = 0;
  const pushDeadline = (date, bills) => {
    const t = diffDays(today, date);
    const varCum = variable.perDay * (t + 1);
    const need = billsCum + varCum - incomeCum - available;
    const workDays = countWorkDays(today, date, daysOff);
    deadlines.push({
      date, iso: toISODate(date), days: t, bills, billsCum, incomeCum, varCum, need, workDays,
      perDay: workDays ? need / workDays : null,
    });
  };
  for (let i = 0; i < occurrences.length; i++) {
    const o = occurrences[i];
    if (o.kind === 'income') {
      incomeCum += o.amount;
      continue;
    }
    billsCum += o.amount;
    const sameDay = occurrences[i + 1]?.iso === o.iso && occurrences[i + 1].kind === 'expense';
    if (sameDay) continue;
    pushDeadline(o.date, occurrences.filter((x) => x.kind === 'expense' && x.iso === o.iso));
  }
  pushDeadline(horizonEnd, []);

  const feasible = deadlines.filter((d) => d.workDays > 0);
  const binding = feasible.reduce((best, d) => (best == null || d.perDay > best.perDay ? d : best), null);
  const metaNet = Math.max(0, binding?.perDay ?? 0);
  const workDaysHorizon = countWorkDays(today, horizonEnd, daysOff);
  const personal = reservesPerDay(reserves, today, daysOff, workDaysHorizon);
  const levels = {
    min: metaNet + pace.fuelPerDay,
    ideal: metaNet + pace.fuelPerDay + pace.maintPerDay + personal.ideal,
    dream: metaNet + pace.fuelPerDay + pace.maintPerDay + personal.ideal + personal.dream,
  };
  const meta = levels.ideal;
  const dayCosts = pace.fuelPerDay + pace.maintPerDay;

  // Contas que vencem sem nenhum dia de trabalho antes (ex.: vence hoje e hoje é folga)
  const impossible = deadlines.filter((d) => d.workDays === 0 && d.need > 0);

  // Hoje
  const todayOff = isDayOff(today, daysOff);
  const todayRevenue = sum(data.income.filter((e) => isUber(e) && e.received_on === todayIso));
  const nextDay = nextWorkDay(today, daysOff);
  const unrealistic = pace.bestDay > 0 ? meta > pace.bestDay : pace.revenuePerDay > 0 && meta > pace.revenuePerDay * 1.3;
  const projectedNet30 = pace.netPerDay * workDaysHorizon; // líquido nos próximos 30 dias, no ritmo atual

  return {
    today, todayIso, D, daysOff, maintRate,
    balance, reserveHeld, personalHeld, available, variable, pace, occurrences, noDueDay,
    deadlines, binding, metaNet, meta, levels, personal, dayCosts, unrealistic, impossible,
    todayOff, todaySkipped: skipped.includes(todayIso), todayRevenue, nextDay, workDaysHorizon, projectedNet30,
    schedule: billSchedule({ occurrences, available, variable, pace, today, daysOff }),
  };
}

/**
 * Calendário de contas com projeção "nesse ritmo": para cada conta, o caixa previsto na data do vencimento
 * = saldo disponível + ritmo líquido recente × dias de trabalho até lá + ganhos fixos − contas − gastos previstos.
 * Se ficar negativo, mostra quanto vai faltar para aquela conta.
 */
export function billSchedule({ occurrences, available, variable, pace, today, daysOff }) {
  let bills = 0;
  let incomes = 0;
  return occurrences.map((o) => {
    if (o.kind === 'income') incomes += o.amount;
    else bills += o.amount;
    const workDays = countWorkDays(today, o.date, daysOff);
    const cash = available + pace.netPerDay * workDays + incomes - bills - variable.perDay * (o.days + 1);
    // Parte desta conta que não fecha: falta depois dela menos a falta que já existia antes dela
    const shortfall = o.kind === 'expense' ? Math.max(0, -cash) - Math.max(0, -(cash + o.amount)) : 0;
    return { ...o, workDays, cash, shortfall };
  });
}

// Alertas: falta prevista para uma conta, contas vencendo em breve e contas sem dia de trabalho antes
export function billAlerts(goal) {
  const alerts = [];
  const when = (days) => (days === 0 ? 'hoje' : days === 1 ? 'amanhã' : `em ${days} dias`);
  for (const b of goal.schedule) {
    if (b.kind !== 'expense') continue;
    const name = b.item.description;
    if (b.shortfall > 0.5)
      alerts.push({
        level: 'danger',
        days: b.days,
        text: `Nesse ritmo, vão faltar ${fmt(b.shortfall)} para ${name} do dia ${b.date.getDate()}${b.days <= 1 ? ` (vence ${when(b.days)})` : ''}.`,
      });
    else if (b.days <= 3)
      alerts.push({ level: 'warn', days: b.days, text: `${name} (${fmt(b.amount)}) vence ${when(b.days)}.` });
  }
  for (const d of goal.impossible)
    alerts.push({
      level: 'danger',
      days: d.days,
      text: `Até ${d.date.toLocaleDateString('pt-BR')} não há dia de trabalho e faltam ${fmt(d.need)} para as contas desse dia.`,
    });
  return alerts.sort((a, b) => (a.level === b.level ? a.days - b.days : a.level === 'danger' ? -1 : 1));
}
