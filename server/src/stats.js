import { query } from './db.js';
import { addDaysIso, DEFAULT_TZ, diffDaysIso, localParts, mondayOf, weekdayOf } from './time.js';

// Atraso permitido para lançar um dia sem perder a sequência
export const GRACE_DAYS = 2;
// Recompensas do carrinho por sequência (a maior já alcançada)
export const STREAK_TIERS = [7, 15, 30, 60];

export async function userTimeZone(userId) {
  const { rows } = await query('select timezone from notification_prefs where user_id = $1', [userId]);
  return rows[0]?.timezone || DEFAULT_TZ;
}

async function daysOffOf(userId) {
  const { rows } = await query('select days_off from driver_settings where user_id = $1', [userId]);
  return rows[0]?.days_off || [];
}

/**
 * Dias com lançamento: qualquer gasto ou ganho com aquela data, feito em até 2 dias depois dela.
 * (Ganhos e gastos fixos não têm data e não contam.)
 */
export async function launchedDays(userId, tz) {
  const { rows } = await query(
    `select day::text as day from (
       select spent_on as day, (created_at at time zone $2)::date as created from daily_expenses where user_id = $1
       union all
       select received_on, (created_at at time zone $2)::date from incomes where user_id = $1
     ) x
     where created <= day + $3::int
     group by day
     order by day`,
    [userId, tz, GRACE_DAYS]
  );
  return rows.map((r) => r.day);
}

/**
 * Dias marcados como "Não rodei": [{ day, in_time }]. Dia que recebeu faturamento depois não conta mais como marcado.
 * in_time: marcado em até 2 dias, então vale como folga na sequência (não soma nem quebra).
 */
export async function skippedDays(userId, tz) {
  const { rows } = await query(
    `select s.day::text as day, (s.created_at at time zone $2)::date <= s.day + $3::int as in_time
       from skipped_days s
      where s.user_id = $1 and not exists (
        select 1 from incomes i where i.user_id = $1 and i.received_on = s.day and (i.category = 'Uber' or i.description ilike '%uber%'))
      order by s.day`,
    [userId, tz, GRACE_DAYS]
  );
  return rows;
}

/**
 * Sequência de dias com lançamento. Folgas são puladas (não contam nem quebram).
 * daysOff: dias da semana (0 a 6) e datas (YYYY-MM-DD) marcadas como "Não rodei".
 * Um dia sem lançamento só quebra a sequência depois de passar o prazo de 2 dias.
 */
export function computeStreak(days, todayIso, daysOff) {
  const launched = new Set(days);
  const first = days[0];
  const result = { current: 0, best: 0, pending: [], launchedToday: launched.has(todayIso) };
  if (!first) return result;
  const isOff = (iso) => daysOff.includes(weekdayOf(iso)) || daysOff.includes(iso);
  const inGrace = (iso) => diffDaysIso(iso, todayIso) <= GRACE_DAYS;

  // Maior sequência, do primeiro lançamento até hoje
  let run = 0;
  for (let d = first; d <= todayIso; d = addDaysIso(d, 1)) {
    if (isOff(d)) continue;
    if (launched.has(d)) result.best = Math.max(result.best, ++run);
    else if (!inGrace(d)) run = 0;
  }
  // Sequência atual, de hoje para trás
  for (let d = todayIso; d >= first; d = addDaysIso(d, -1)) {
    if (isOff(d)) continue;
    if (launched.has(d)) result.current++;
    else if (inGrace(d)) {
      if (d !== todayIso) result.pending.push(d); // ainda dá para lançar
    } else break;
  }
  return result;
}

/**
 * Lucro da Uber por semana (segunda a domingo): faturamento − combustível − reserva de manutenção (km × R$/km).
 * Devolve a semana atual (até hoje), a passada e a anterior a ela.
 */
export async function weeklySummary(userId, todayIso) {
  const monday = mondayOf(todayIso);
  const start = addDaysIso(monday, -14);
  const [incomes, fuel, logs, items] = await Promise.all([
    query(
      `select received_on::text as day, sum(amount)::float as amount from incomes
        where user_id = $1 and received_on >= $2 and received_on <= $3
          and (category = 'Uber' or description ilike '%uber%')
        group by received_on`,
      [userId, start, todayIso]
    ),
    query(
      `select spent_on::text as day, sum(amount)::float as amount from daily_expenses
        where user_id = $1 and spent_on >= $2 and spent_on <= $3 and category in ('Combustível', 'Recarga')
        group by spent_on`,
      [userId, start, todayIso]
    ),
    query(
      `select i.received_on::text as day, sum(coalesce(w.km_total, 0))::float as km
         from work_logs w join incomes i on i.id = w.income_id
        where w.user_id = $1 and i.received_on >= $2 and i.received_on <= $3
        group by i.received_on`,
      [userId, start, todayIso]
    ),
    query('select coalesce(sum(cost / interval_km), 0)::float as rate from maintenance_items where user_id = $1', [userId]),
  ]);
  const rate = items.rows[0].rate;
  const byDay = new Map();
  const get = (day) => byDay.get(day) || byDay.set(day, { day, revenue: 0, fuel: 0, km: 0 }).get(day);
  incomes.rows.forEach((r) => (get(r.day).revenue += r.amount));
  fuel.rows.forEach((r) => (get(r.day).fuel += r.amount));
  logs.rows.forEach((r) => (get(r.day).km += r.km));

  const week = (from, to) => {
    const days = [...byDay.values()]
      .filter((d) => d.day >= from && d.day <= to)
      .map((d) => ({ ...d, maintenance: d.km * rate, profit: d.revenue - d.fuel - d.km * rate }));
    const worked = days.filter((d) => d.revenue > 0);
    const best = worked.reduce((b, d) => (!b || d.profit > b.profit ? d : b), null);
    const sum = (k) => days.reduce((a, d) => a + d[k], 0);
    return {
      from, to,
      revenue: sum('revenue'), fuel: sum('fuel'), maintenance: sum('maintenance'), profit: sum('profit'),
      daysWorked: worked.length,
      bestDay: best && { day: best.day, profit: best.profit, revenue: best.revenue },
    };
  };
  const current = week(monday, todayIso);
  const last = week(addDaysIso(monday, -7), addDaysIso(monday, -1));
  const previous = week(start, addDaysIso(monday, -8));
  const change = previous.profit > 0 ? (last.profit - previous.profit) / previous.profit : null;
  return { current, last, previous, change };
}

// Tudo o que a tela inicial precisa: sequência, recompensas e resumo semanal
export async function userStats(userId) {
  const tz = await userTimeZone(userId);
  const { iso: todayIso } = localParts(new Date(), tz);
  const [days, daysOff, skips, weeks, any] = await Promise.all([
    launchedDays(userId, tz),
    daysOffOf(userId),
    skippedDays(userId, tz),
    weeklySummary(userId, todayIso),
    query(
      'select exists (select 1 from incomes where user_id = $1) or exists (select 1 from daily_expenses where user_id = $1) as has',
      [userId]
    ),
  ]);
  const streak = computeStreak(days, todayIso, [...daysOff, ...skips.filter((s) => s.in_time).map((s) => s.day)]);
  return {
    today: todayIso,
    timezone: tz,
    hasLaunch: any.rows[0].has, // libera o convite para os avisos
    streak,
    skipped: skips.map((s) => s.day).filter((day) => diffDaysIso(day, todayIso) <= 30), // dias marcados como "Não rodei"
    unlocked: STREAK_TIERS.filter((t) => streak.best >= t),
    nextTier: STREAK_TIERS.find((t) => streak.best < t) ?? null,
    weeks,
  };
}
