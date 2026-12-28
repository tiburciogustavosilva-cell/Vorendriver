// node --test web/src/lib/quick.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { countWorkDays, nextWorkDay } from './driver.js';
import { parseISODate, toISODate } from './format.js';
import { keepDate, keptDate, pendingDays, repeatedExpenses, usualValues } from './quick.js';

test('valores de costume: os 2 mais comuns, em ordem', () => {
  const logs = [152, 148, 181, 179, 90, null].map((km_total) => ({ km_total }));
  assert.deepEqual(usualValues(logs, 'km_total'), [150, 180]);
  assert.deepEqual(usualValues([], 'fuel'), []);
  // recarga de moto custa poucos reais: de 10 em 10 ela sumiria
  assert.deepEqual(usualValues([{ fuel: 4.2 }, { fuel: 3.9 }], 'fuel', 1), [4]);
});

test('data mantida: vale por 30 minutos e some ao salvar em Hoje ou Ontem', () => {
  const min = 60 * 1000;
  assert.equal(keptDate(0), null);
  keepDate('2026-12-12', 0);
  assert.equal(keptDate(29 * min), '2026-12-12');
  assert.equal(keptDate(30 * min), null);
  keepDate('2026-12-12', 0);
  keepDate(null, min);
  assert.equal(keptDate(2 * min), null);
});

test('gastos repetidos: conta cada gasto uma vez e ignora os antigos e o combustível do dia', () => {
  const e = (id, description, amount, spent_on = '2026-12-10') => ({ id, description, category: 'Alimentação', amount, spent_on });
  const list = [e(1, 'Almoço', 25), e(1, 'Almoço', 25), e(2, 'almoço ', 25), e(3, 'Café', 8), e(3, 'Café', 8), e(4, 'Combustível Uber', 60), e(5, 'Combustível Uber', 60), e(6, 'Pão', 5, '2026-10-01'), e(7, 'Pão', 5)];
  const out = repeatedExpenses(list, '2026-12-22');
  assert.deepEqual(out.map((g) => [g.description, g.amount, g.times]), [['Almoço', 25, 2]]);
});

test('dias pendentes: pula folga, "Não rodei", dias lançados, hoje e o que veio antes do primeiro lançamento', () => {
  // 2026-12-22 é terça; 20 é domingo
  const recent = { logs: [{ date: '2026-12-16' }, { date: '2026-12-18' }], incomes: [], daily: [{ spent_on: '2026-12-17' }] };
  assert.deepEqual(pendingDays({ recent, daysOff: [0, '2026-12-19'], todayIso: '2026-12-22' }), ['2026-12-17', '2026-12-21']);
  assert.deepEqual(pendingDays({ recent: { logs: [], incomes: [], daily: [] }, daysOff: [], todayIso: '2026-12-22' }), []);
});

test('"Não rodei" conta como folga nas datas', () => {
  const [from, to] = ['2026-12-21', '2026-12-27'].map(parseISODate);
  assert.equal(countWorkDays(from, to, [0]), 6);
  assert.equal(countWorkDays(from, to, [0, '2026-12-22']), 5);
  // só trabalha às terças e não rodou nesta: vai para a próxima
  assert.equal(toISODate(nextWorkDay(parseISODate('2026-12-22'), [0, 1, 3, 4, 5, 6, '2026-12-22'])), '2026-12-29');
});
