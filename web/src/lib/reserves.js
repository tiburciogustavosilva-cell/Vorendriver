import { countWorkDays, diffDays } from './driver.js';
import { parseISODate } from './format.js';

export const RESERVE_KINDS = [
  { id: 'emergencia', icon: 'lifebuoy', name: 'Reserva de emergência', hint: 'O ideal é juntar de 3 a 6 meses dos seus gastos. Use "guardar por mês".' },
  { id: 'ferias', icon: 'umbrella', name: 'Férias', hint: 'Valor da viagem e a data: a meta divide até lá.' },
  { id: 'ipva', icon: 'file', name: 'IPVA', hint: 'Valor do IPVA e a data do vencimento (ou da 1ª parcela).' },
  { id: 'seguro', icon: 'shield', name: 'Seguro do veículo', hint: 'Valor da renovação e a data em que vence.' },
  { id: 'impostos', icon: 'bank', name: 'Impostos / INSS', hint: 'Ex.: DAS do MEI ou carnê do INSS. Informe o valor por mês.' },
  { id: 'objetivo', icon: 'star', name: 'Objetivo', hint: 'Um sonho ou compra. Entra só na meta dos sonhos.' },
  { id: 'outro', icon: 'box', name: 'Outra reserva', hint: 'Valor e data, ou um valor por mês.' },
];
export const reserveKind = (id) => RESERVE_KINDS.find((k) => k.id === id) || RESERVE_KINDS.at(-1);

/**
 * Quanto guardar por dia de trabalho para uma reserva.
 * - Com valor por mês: valor ÷ dias de trabalho dos próximos 30 dias (para quando a meta for atingida).
 * - Com valor e data: o que falta ÷ dias de trabalho até a data.
 */
export function reservePlan(r, today, daysOff, workDays30) {
  const saved = Number(r.saved) || 0;
  const target = r.target_amount != null ? Number(r.target_amount) : null;
  const remaining = target != null ? Math.max(0, target - saved) : null;
  const progress = target ? Math.min(1, saved / target) : null;
  const base = { saved, target, remaining, progress, done: target != null && remaining <= 0.005 };
  if (base.done) return { ...base, perDay: 0, perMonth: 0 };

  if (r.monthly_amount != null) {
    const perMonth = Number(r.monthly_amount);
    let perDay = workDays30 ? perMonth / workDays30 : 0;
    if (remaining != null) perDay = Math.min(perDay, remaining); // não passa do que falta
    const monthsLeft = remaining != null ? Math.ceil(remaining / perMonth) : null;
    return { ...base, perDay, perMonth, monthsLeft, mode: 'monthly' };
  }

  const end = parseISODate(r.target_date);
  const daysLeft = diffDays(today, end);
  const workDays = Math.max(1, countWorkDays(today, end, daysOff));
  const perDay = remaining / workDays;
  return { ...base, perDay, perMonth: perDay * workDays30, workDays, daysLeft, late: daysLeft < 0, mode: 'target' };
}

// Soma por dia: reservas (entram na meta ideal) e objetivos (entram na meta dos sonhos)
export function reservesPerDay(reserves, today, daysOff, workDays30) {
  let ideal = 0;
  let dream = 0;
  const plans = reserves.map((r) => {
    const plan = reservePlan(r, today, daysOff, workDays30);
    if (r.kind === 'objetivo') dream += plan.perDay;
    else ideal += plan.perDay;
    return { reserve: r, plan };
  });
  return { ideal, dream, plans };
}
