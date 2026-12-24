// node --test web/src/lib/simulate.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { compareCharging, ridePrice } from './simulate.js';

test('preço da corrida por fora', () => {
  const trip = { km: 10.5, min: 90 };
  assert.equal(ridePrice({ ...trip, unit: 'km', rate: 2 }), 21);
  assert.equal(ridePrice({ ...trip, unit: 'min', rate: 0.5 }), 45);
  assert.equal(ridePrice({ ...trip, unit: 'hora', rate: 40 }), 60);
  assert.equal(ridePrice({ unit: 'hora', rate: 40, km: null, min: null }), null);
  assert.equal(ridePrice({ ...trip, unit: 'km', rate: NaN }), null);
});

test('recarga em casa ou no eletroposto', () => {
  const r = compareCharging({ home: 1, station: 2, kmPerKwh: 5, kmPerDay: 100, days: 20 });
  assert.deepEqual(r, { perKmHome: 0.2, perKmStation: 0.4, best: 'casa', savingPerMonth: 400 });
  assert.equal(compareCharging({ home: 1, station: 2, kmPerKwh: 0, kmPerDay: 100, days: 20 }), null);
});
