// Atalhos do lançamento rápido, tirados dos últimos 30 dias da própria pessoa
import { parseISODate, toISODate } from './format.js';
import { addDays, isDayFuel, isDayOff, isUber } from './driver.js';

const PENDING_WINDOW = 7; // até quantos dias para trás o app oferece colocar em dia

const KEEP_DATE = 30 * 60 * 1000; // depois disso o formulário volta a abrir em Hoje
let kept = null;

/** "Outra data" do último lançamento salvo, para lançar vários no mesmo dia. Salvar em Hoje ou Ontem (iso vazio) esquece. */
export const keepDate = (iso, now = Date.now()) => {
  kept = iso ? { iso, at: now } : null;
};
export const keptDate = (now = Date.now()) => (kept && now - kept.at < KEEP_DATE ? kept.iso : null);

/** Valores de costume de um campo do dia (km, combustível), arredondados de step em step. No máximo 2, do menor para o maior. */
export function usualValues(logs, field, step = 10) {
  const count = new Map();
  for (const log of logs) {
    const value = Math.round(Number(log[field]) / step) * step;
    if (value > 0) count.set(value, (count.get(value) || 0) + 1);
  }
  return [...count]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([value]) => value)
    .sort((a, b) => a - b);
}

/** Gastos que se repetem (mesma descrição, categoria e valor, 2 vezes ou mais nos últimos 30 dias), do mais comum ao menos. */
export function repeatedExpenses(entries, todayIso) {
  const from = toISODate(addDays(parseISODate(todayIso), -30));
  const groups = new Map();
  // a lista do mês e a dos últimos 30 dias se sobrepõem: cada gasto conta uma vez só
  for (const e of new Map(entries.map((x) => [x.id, x])).values()) {
    if (e.spent_on < from || isDayFuel(e)) continue;
    const amount = Number(e.amount);
    const key = `${e.description.trim().toLowerCase()}|${e.category}|${amount}`;
    const group = groups.get(key) || { key, description: e.description, category: e.category, amount, times: 0 };
    group.times++;
    groups.set(key, group);
  }
  return [...groups.values()]
    .filter((g) => g.times > 1)
    .sort((a, b) => b.times - a.times)
    .slice(0, 4);
}

/**
 * Dias de trabalho da última semana ainda sem faturamento, do mais antigo ao mais novo.
 * Sem hoje, sem folgas (nem "Não rodei", que vem em daysOff) e nada antes do primeiro lançamento.
 */
export function pendingDays({ recent, daysOff, todayIso }) {
  const revenue = new Set([...recent.logs.map((l) => l.date), ...recent.incomes.filter(isUber).map((e) => e.received_on)]);
  const all = [...revenue, ...recent.incomes.map((e) => e.received_on), ...recent.daily.map((e) => e.spent_on)];
  if (!all.length) return [];
  const first = all.reduce((a, b) => (a < b ? a : b));
  const out = [];
  for (let i = PENDING_WINDOW; i >= 1; i--) {
    const day = addDays(parseISODate(todayIso), -i);
    const iso = toISODate(day);
    if (iso > first && !revenue.has(iso) && !isDayOff(day, daysOff)) out.push(iso);
  }
  return out;
}
