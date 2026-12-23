// node --test server/src/billing.test.js   (não abre conexão nem chama o Asaas: só testa as regras)
process.env.DATABASE_URL ||= 'postgres://x';
process.env.ASAAS_API_KEY ||= 'teste';
process.env.TZ ||= 'America/Sao_Paulo';

import test from 'node:test';
import assert from 'node:assert/strict';

const { accessOf, addMonthsIso, GRACE_DAYS } = await import('./billing.js');
const { isValidCpfCnpj } = await import('./validation.js');

test('próxima cobrança: mesmo dia do mês seguinte, ou o último dia', () => {
  assert.equal(addMonthsIso('2026-12-23', 1), '2027-01-23');
  assert.equal(addMonthsIso('2027-01-31', 1), '2027-02-28');
  assert.equal(addMonthsIso('2028-01-31', 1), '2028-02-29');
});

test('CPF e CNPJ: confere os dígitos verificadores', () => {
  assert.equal(isValidCpfCnpj('52998224725'), true);
  assert.equal(isValidCpfCnpj('52998224724'), false);
  assert.equal(isValidCpfCnpj('11111111111'), false);
  assert.equal(isValidCpfCnpj('11222333000181'), true);
  assert.equal(isValidCpfCnpj('11222333000180'), false);
  assert.equal(isValidCpfCnpj('123'), false);
});

const now = new Date('2026-12-23T15:00:00-03:00');

test('teste grátis em andamento', () => {
  const a = accessOf({ trial_ends_at: '2026-12-26T10:00:00-03:00' }, now);
  assert.equal(a.status, 'trial');
  assert.equal(a.daysLeft, 3);
});

test('teste grátis acabou e nunca pagou: bloqueia', () => {
  assert.deepEqual(accessOf({ trial_ends_at: '2026-12-20T10:00:00-03:00' }, now), {
    status: 'blocked',
    reason: 'trial_over',
    paidUntil: null,
  });
});

test('pago: libera até a próxima cobrança, com tolerância', () => {
  assert.equal(accessOf({ trial_ends_at: '2026-01-01T00:00:00Z', paid_until: '2027-01-10' }, now).status, 'active');
  const late = accessOf({ trial_ends_at: '2026-01-01T00:00:00Z', paid_until: '2026-12-21' }, now);
  assert.equal(GRACE_DAYS, 3);
  assert.deepEqual([late.status, late.late], ['active', true]);
  const expired = accessOf({ trial_ends_at: '2026-01-01T00:00:00Z', paid_until: '2026-12-19' }, now);
  assert.deepEqual([expired.status, expired.reason], ['blocked', 'expired']);
});
