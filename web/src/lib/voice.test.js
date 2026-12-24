// node --test web/src/lib/voice.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSpeech } from './voice.js';

const cases = [
  ['fiz 280, 60 de gasolina, 150 km', { amount: 280, fuel: 60, km_total: 150 }],
  ['Fiz R$ 280 60 de gasolina 150 km', { amount: 280, fuel: 60, km_total: 150 }],
  ['fiz duzentos e oitenta sessenta de gasolina cento e cinquenta quilômetros', { amount: 280, fuel: 60, km_total: 150 }],
  ['duzentos e oitenta e sessenta de gasolina', { amount: 280, fuel: 60 }],
  ['abasteci 60 e fiz 280', { fuel: 60, amount: 280 }],
  ['60 de gasolina, fiz 280', { fuel: 60, amount: 280 }],
  ['fiz 280 gasolina 60', { amount: 280, fuel: 60 }],
  ['fiz 280, 25 de recarga, 150 km', { amount: 280, fuel: 25, km_total: 150 }],
  ['recarreguei 25 e fiz 280', { fuel: 25, amount: 280 }],
  ['fiz 280, gastei 40 no eletroposto', { amount: 280, fuel: 40 }],
  ['fiz 280, carreguei em casa e rodei 150', { amount: 280, km_total: 150 }],
  ['carreguei em casa, 280 reais, 150 km', { amount: 280, km_total: 150 }],
  ['fiz 280, sem recarga, rodei 150', { amount: 280, km_total: 150 }],
  ['sem recarga, 280 reais, 150 km', { amount: 280, km_total: 150 }],
  ['fiz 280, gasolina, 60', { amount: 280, fuel: 60 }],
  ['ontem eu fiz 310 reais e 50 centavos', { amount: 310.5, when: 'ontem' }],
  ['hoje deu 1.250 rodei 200', { amount: 1250, km_total: 200, when: 'hoje' }],
  ['fiz mil e duzentos', { amount: 1200 }],
  ['fiz 180 na Uber e 95 na 99', { amount: 275 }],
  ['300 reais, 8 horas e meia, 40 km sem passageiro', { amount: 300, hours: 8.5, km_empty: 40 }],
  ['fiz 200 em 8h30', { amount: 200, hours: 8.5 }],
  ['fiz vinte e um', { amount: 21 }],
  ['280', { amount: 280 }],
];
for (const [text, expected] of cases) test(text, () => assert.deepEqual(parseSpeech(text), expected));

test('sem número não preenche nada', () => {
  for (const text of ['', 'oi tudo bem', 'hoje foi um dia ruim']) assert.equal(parseSpeech(text), null);
});
