// node --test web/src/lib/words.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { wordsFor } from './words.js';

test('elétrico fala de recarga, no carro e na moto', () => {
  const car = wordsFor('motorista', true);
  const moto = wordsFor('motoboy', true);
  assert.equal(car.vehicle, 'carro');
  assert.equal(moto.vehicle, 'moto');
  assert.equal(car.fuel, 'Recarga');
  assert.equal(car.label('Combustível'), 'Combustível'); // gasto de antes da troca continua com o nome certo
  assert.equal(moto.label('Recarga Uber'), 'Recarga das entregas');
  assert.equal(moto.label('Uber'), 'Entregas');
});

test('combustão continua igual, também sem a informação', () => {
  assert.equal(wordsFor('motorista').fuel, 'Combustível');
  assert.equal(wordsFor('motoboy', false).label('Combustível Uber'), 'Combustível das entregas');
});
