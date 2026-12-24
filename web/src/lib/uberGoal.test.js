// node --test web/src/lib/uberGoal.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { addDays } from './driver.js';
import { toISODate } from './format.js';
import { computeDynamicGoal } from './uberGoal.js';

const ago = (n) => toISODate(addDays(new Date(), -n));
const day = (n, category, amount) => ({
  income: { received_on: ago(n), category: 'Uber', description: 'Uber', amount: 300 },
  expense: amount && { spent_on: ago(n), category, description: `${category} Uber`, amount },
});
const settings = { days_off: [], km_per_day: 150, ref_revenue: 290, ref_fuel: 90, ref_charge: 7 };
const pace = (days, electric) =>
  computeDynamicGoal({
    data: { fixed: [], daily: [], income: [], fixedIncome: [] },
    recent: { logs: [], incomes: days.map((d) => d.income), daily: days.map((d) => d.expense).filter(Boolean) },
    monthLogs: [], maintItems: [], settings, electric,
  }).pace;

test('depois da troca, a meta não leva o gasto com a outra energia', () => {
  const gas = [day(9, 'Combustível', 90), day(8, 'Combustível', 90)];
  assert.equal(pace(gas, false).fuelPerDay, 90);
  assert.equal(pace(gas, true).fuelPerDay, 7); // ainda sem recarga lançada: vale a referência
  assert.equal(pace([...gas, day(3, 'Recarga', 20), day(2, 'Recarga', 30)], true).fuelPerDay, 25);
  assert.equal(pace([day(9, 'Recarga', 20), day(2, 'Combustível', 80), day(1)], false).fuelPerDay, 40); // e na volta
});
