// Período de Resultados: um mês, 3 meses, um ano ou datas escolhidas. start e end são os dois inclusos.
import { addDays, diffDays, startOfDay } from './driver.js';
import { daysInMonth, isCurrentMonth, monthLabel, parseISODate, toISODate } from './format.js';

export const MAX_DAYS = 731; // datas personalizadas: até 2 anos

const endOfMonth = (d) => new Date(d.getFullYear(), d.getMonth() + 1, 0);
const startOfMonth = (d) => new Date(d.getFullYear(), d.getMonth(), 1);
const min = (a, b) => (a < b ? a : b);
const max = (a, b) => (a > b ? a : b);

/** kind: mes | tri | ano. ref é um dia dentro do período (nos 3 meses, dentro do último). */
export function periodOf(kind, ref = new Date()) {
  const y = ref.getFullYear();
  const m = ref.getMonth();
  if (kind === 'ano') return { kind, start: new Date(y, 0, 1), end: new Date(y, 11, 31) };
  return { kind, start: new Date(y, m - (kind === 'tri' ? 2 : 0), 1), end: new Date(y, m + 1, 0) };
}
export const customPeriod = (startIso, endIso) => ({ kind: 'datas', start: parseISODate(startIso), end: parseISODate(endIso) });
export const shiftPeriod = ({ kind, end }, delta) =>
  periodOf(kind, new Date(end.getFullYear() + (kind === 'ano' ? delta : 0), end.getMonth() + (kind === 'ano' ? 0 : delta * (kind === 'tri' ? 3 : 1)), 1));
export const isInPeriod = (iso, { start, end }) => iso >= toISODate(start) && iso <= toISODate(end);
export const periodKey = ({ start, end }) => `${toISODate(start)}_${toISODate(end)}`;

/** Motivo de as datas escolhidas não servirem, ou '' se estiver tudo certo */
export function customError(startIso, endIso) {
  if (!startIso || !endIso) return 'Escolha as duas datas.';
  if (startIso < '2000-01-01' || endIso < '2000-01-01') return 'Confira o ano das datas.';
  if (startIso > endIso) return 'A data inicial precisa vir antes da final.';
  if (diffDays(parseISODate(startIso), parseISODate(endIso)) >= MAX_DAYS) return 'Escolha um período de até 2 anos.';
  return '';
}

const shortMonth = (d) => d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');
const shortDay = (d) => d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
export function periodLabel({ kind, start, end }) {
  if (kind === 'mes') return monthLabel(start.getFullYear(), start.getMonth());
  if (kind === 'ano') return String(start.getFullYear());
  if (kind === 'datas') return `${shortDay(start)} a ${shortDay(end)}`;
  const from = shortMonth(start) + (start.getFullYear() === end.getFullYear() ? '' : ` de ${start.getFullYear()}`);
  return `${from.charAt(0).toUpperCase()}${from.slice(1)} a ${shortMonth(end)} de ${end.getFullYear()}`;
}

/** Quantos meses cabem entre as datas: mês inteiro vale 1, pedaço vale dias ÷ dias do mês */
export function monthsBetween(start, end) {
  let total = 0;
  for (let m = startOfMonth(start); m <= end; m = new Date(m.getFullYear(), m.getMonth() + 1, 1))
    total += (diffDays(max(m, start), min(endOfMonth(m), end)) + 1) / daysInMonth(m.getFullYear(), m.getMonth());
  return total;
}

/**
 * Quanto do período conta para o que é mensal (fixos, depreciação) e para as médias.
 *  - um mês: igual sempre foi, os fixos entram inteiros
 *  - os outros: um fixo por mês (nas datas personalizadas, proporcional aos dias), sem contar meses
 *    que ainda não chegaram nem meses de antes de a pessoa usar o app
 */
export function periodSpan(period, data, now = new Date()) {
  const { kind, start, end } = period;
  const today = startOfDay(now);
  const hasToday = start <= today && today <= end;
  if (kind === 'mes') {
    const N = end.getDate();
    const days = isCurrentMonth(start.getFullYear(), start.getMonth()) ? today.getDate() : N;
    return { from: start, to: end, fixedMonths: 1, elapsedMonths: days / N, days, hasToday, late: false };
  }
  const used = [
    ...data.income.map((e) => parseISODate(e.received_on)),
    ...data.daily.map((e) => parseISODate(e.spent_on)),
    ...[...data.fixed, ...data.fixedIncome].map((f) => new Date(f.created_at)),
  ];
  const first = used.length ? startOfMonth(used.reduce(min)) : addDays(end, 1);
  const from = max(start, first);
  const to = min(end, endOfMonth(today));
  const until = min(end, today);
  return {
    from,
    to,
    fixedMonths: from > to ? 0 : monthsBetween(from, to),
    elapsedMonths: from > until ? 0 : monthsBetween(from, until),
    days: Math.max(0, diffDays(from, until) + 1),
    hasToday,
    late: used.length > 0 && from > start && from <= to, // começou a usar no meio do período
  };
}

/** Divide o período em dias, semanas (de segunda a domingo) ou meses, para os gráficos */
export function buckets(start, end, unit) {
  const list = [];
  for (let s = start; s <= end; ) {
    const e = min(end, unit === 'dia' ? s : unit === 'semana' ? addDays(s, (7 - s.getDay()) % 7) : endOfMonth(s));
    list.push({ start: s, end: e, from: toISODate(s), to: toISODate(e) });
    s = addDays(e, 1);
  }
  return list;
}
export const bucketUnit = ({ start, end }) => {
  const n = diffDays(start, end) + 1;
  return n <= 45 ? 'dia' : n <= 120 ? 'semana' : 'mes';
};
