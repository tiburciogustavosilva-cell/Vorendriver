// Calcula a meta do dia no servidor com o MESMO código do front-end (web/src/lib),
// para as notificações usarem exatamente os mesmos números que o motorista vê.
import { query } from './db.js';
import { computeDynamicGoal } from '../../web/src/lib/uberGoal.js';
import { skippedDays, userTimeZone } from './stats.js';
import { addDaysIso } from './time.js';

const SETTINGS_DEFAULTS = {
  car_value: 0, depreciation_pct: 10, days_off: [], km_per_day: 150, ref_revenue: 290, ref_fuel: 90, ref_charge: 0,
  fuel_type: 'gasolina', price_gas: 0, price_ethanol: 0, kml_gas: 0, kml_ethanol: 0,
};

const uberDays = (userId, start, end) =>
  query(
    `select w.id, i.received_on as date, i.amount as revenue, coalesce(e.amount, 0) as fuel, w.km_total, w.km_empty, w.hours
       from work_logs w join incomes i on i.id = w.income_id left join daily_expenses e on e.id = w.fuel_expense_id
      where w.user_id = $1 and i.received_on >= $2 and i.received_on < $3`,
    [userId, start, end]
  ).then((r) => r.rows);

// todayIso: hoje no fuso do servidor (TZ, padrão America/Sao_Paulo), igual ao new Date() do cálculo
export async function loadGoal(userId, todayIso) {
  const monthStart = `${todayIso.slice(0, 7)}-01`;
  const [y, m] = todayIso.split('-').map(Number);
  const monthEnd = `${m === 12 ? y + 1 : y}-${String((m % 12) + 1).padStart(2, '0')}-01`;
  const recentStart = addDaysIso(todayIso, -30);
  const q = (sql, params) => query(sql, params).then((r) => r.rows);

  const [fixed, daily, income, fixedIncome, monthLogs, rLogs, rIncomes, rDaily, settingsRows, maintItems, reserves, reserveMoves, skips, users] =
    await Promise.all([
      q('select * from fixed_expenses where user_id = $1', [userId]),
      q('select * from daily_expenses where user_id = $1 and spent_on >= $2 and spent_on < $3', [userId, monthStart, monthEnd]),
      q('select * from incomes where user_id = $1 and received_on >= $2 and received_on < $3', [userId, monthStart, monthEnd]),
      q('select * from fixed_incomes where user_id = $1', [userId]),
      uberDays(userId, monthStart, monthEnd),
      uberDays(userId, recentStart, todayIso),
      q('select * from incomes where user_id = $1 and received_on >= $2 and received_on < $3', [userId, recentStart, todayIso]),
      q('select * from daily_expenses where user_id = $1 and spent_on >= $2 and spent_on < $3', [userId, recentStart, todayIso]),
      q('select * from driver_settings where user_id = $1', [userId]),
      q('select * from maintenance_items where user_id = $1', [userId]),
      q(
        `select r.*, coalesce(sum(m.amount), 0) as saved from personal_reserves r
           left join reserve_moves m on m.reserve_id = r.id where r.user_id = $1 group by r.id`,
        [userId]
      ),
      q('select * from reserve_moves where user_id = $1 and moved_on >= $2 and moved_on < $3', [userId, monthStart, monthEnd]),
      userTimeZone(userId).then((tz) => skippedDays(userId, tz)),
      q('select electric from users where id = $1', [userId]),
    ]);

  return computeDynamicGoal({
    data: { fixed, daily, income, fixedIncome },
    recent: { logs: rLogs, incomes: rIncomes, daily: rDaily },
    monthLogs,
    settings: { ...SETTINGS_DEFAULTS, ...(settingsRows[0] || {}) },
    maintItems,
    reserves,
    reserveMoves,
    skipped: skips.map((s) => s.day),
    electric: Boolean(users[0]?.electric),
  });
}
