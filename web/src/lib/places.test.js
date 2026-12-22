// node --test web/src/lib/places.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { mergePlaces, parseCep, splitNumber } from './places.js';

test('separa o número da casa, sem mexer em número que é nome de rua', () => {
  assert.deepEqual(splitNumber('Rua Augusta 1507, São Paulo'), ['Rua Augusta, São Paulo', '1507']);
  assert.deepEqual(splitNumber('Avenida Paulista, 1000'), ['Avenida Paulista', '1000']);
  assert.deepEqual(splitNumber('Rua 25 de Março 100'), ['Rua 25 de Março', '100']);
  for (const same of ['Rua 25 de Março', 'Rua 10, Goiânia', 'BR 101', 'aeroporto congon']) assert.deepEqual(splitNumber(same), [same, null]);
});

test('o mesmo número em outra rua não passa na frente da rua pedida', () => {
  const street = { label: 'Rua Augusta', detail: 'SP', street: 'Rua Augusta', isStreet: true };
  const other = { label: 'Rua Valadão, 1507', detail: 'Guarulhos', street: 'Rua Valadão', number: '1507' };
  const exact = { label: 'Rua Augusta, 1507', detail: 'SP', street: 'Rua Augusta', number: '1507' };
  assert.deepEqual(mergePlaces([other], [street, street], '1507'), [{ ...street, missing: '1507' }, other]);
  assert.equal(mergePlaces([other, exact], [street], '1507')[0], exact);
});

test('reconhece CEP com ou sem número', () => {
  assert.deepEqual(parseCep('01310-100'), { cep: '01310100', number: null });
  assert.deepEqual(parseCep('01.310-100, 1000'), { cep: '01310100', number: '1000' });
  for (const no of ['01310-10', 'Rua 01310-100', '013101001']) assert.equal(parseCep(no), null);
});
