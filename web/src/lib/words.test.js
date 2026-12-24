// node --test web/src/lib/words.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { wordsFor } from './words.js';

test('elétrico fala de recarga, no carro e na moto', () => {
  const car = wordsFor('motorista', true);
  const moto = wordsFor('motoboy', true);
  assert.equal(car.vehicle, 'carro');
  assert.equal(moto.vehicle, 'moto');
  assert.equal(car.label('Combustível'), 'Recarga');
  assert.equal(moto.label('Combustível Uber'), 'Recarga das entregas');
  assert.equal(car.label('Combustível do gerador'), 'Combustível do gerador'); // texto da pessoa não muda
  assert.equal(moto.label('Uber'), 'Entregas');
});

test('combustão continua igual, também sem a informação', () => {
  assert.equal(wordsFor('motorista').label('Combustível'), 'Combustível');
  assert.equal(wordsFor('motoboy', false).label('Combustível Uber'), 'Combustível das entregas');
});
