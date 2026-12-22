// DATABASE_URL=postgres://x node --test server/src/stats.test.js   (não abre conexão: só testa a conta)
import test from 'node:test';
import assert from 'node:assert/strict';
import { computeStreak } from './stats.js';

const days = ['2026-12-14', '2026-12-15', '2026-12-17', '2026-12-18']; // faltou a quarta, 16
test('um dia sem lançar quebra a sequência depois do prazo', () => {
  assert.equal(computeStreak(days, '2026-12-19', []).current, 2);
});
test('"Não rodei" não soma nem quebra', () => {
  const s = computeStreak(days, '2026-12-19', ['2026-12-16']);
  assert.deepEqual([s.current, s.best], [4, 4]);
});
test('"Não rodei" hoje não fica pendente', () => {
  assert.deepEqual(computeStreak(days, '2026-12-20', ['2026-12-19', '2026-12-16']).pending, []);
});
