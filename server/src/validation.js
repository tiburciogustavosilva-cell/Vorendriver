import { z } from 'zod';
import { HttpError } from './errors.js';

const isoDate = z
  .string('Data inválida.')
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida.')
  .refine((s) => !Number.isNaN(Date.parse(s)), 'Data inválida.');

// CPF (11 dígitos) ou CNPJ (14), conferindo os dígitos verificadores
export function isValidCpfCnpj(digits) {
  if (!/^(\d{11}|\d{14})$/.test(digits) || /^(\d)\1+$/.test(digits)) return false;
  const n = digits.split('').map(Number);
  if (n.length === 11) {
    const dv = (len) => {
      const sum = n.slice(0, len).reduce((acc, d, i) => acc + d * (len + 1 - i), 0);
      const r = (sum * 10) % 11;
      return r === 10 ? 0 : r;
    };
    return dv(9) === n[9] && dv(10) === n[10];
  }
  const dv = (len) => {
    const weights = len === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const r = n.slice(0, len).reduce((acc, d, i) => acc + d * weights[i], 0) % 11;
    return r < 2 ? 0 : 11 - r;
  };
  return dv(12) === n[12] && dv(13) === n[13];
}

const description = z
  .string('Informe uma descrição.')
  .trim()
  .min(1, 'Informe uma descrição.')
  .max(120, 'A descrição pode ter no máximo 120 caracteres.');

const category = z.string('Categoria inválida.').trim().min(1, 'Categoria inválida.').max(60, 'Categoria inválida.');
const money = (min, msg) => z.coerce.number(msg).min(min, msg).max(9999999999.99, msg);
const positiveMoney = money(0.01, 'Informe um valor maior que zero.');
const nonNegativeMoney = money(0, 'Informe um valor válido.');
const optionalNumber = (min, max, msg) => z.number(msg).min(min, msg).max(max, msg).nullable().optional();
const dayOfMonth = (msg) => z.number(msg).int(msg).min(1, msg).max(31, msg).nullable();

export const schemas = {
  dailyExpense: z.object({ description, category, amount: positiveMoney, spent_on: isoDate }),
  income: z.object({ description, category, amount: positiveMoney, received_on: isoDate }),
  fixedExpense: z.object({
    description,
    category,
    amount: nonNegativeMoney,
    due_day: dayOfMonth('O dia de vencimento deve ser entre 1 e 31.').optional(),
    active: z.boolean().optional(),
  }),
  fixedIncome: z.object({
    description,
    category,
    amount: nonNegativeMoney,
    receive_day: dayOfMonth('O dia do recebimento deve ser entre 1 e 31.').optional(),
    active: z.boolean().optional(),
  }),
  uberDay: z
    .object({
      date: isoDate,
      amount: positiveMoney,
      fuel: z.coerce.number('Combustível inválido.').min(0, 'Combustível inválido.').optional().default(0),
      km_total: optionalNumber(0, 5000, 'Km rodado inválido.'),
      km_empty: optionalNumber(0, 5000, 'Km vazio inválido.'),
      hours: optionalNumber(0, 24, 'As horas trabalhadas devem ficar entre 0 e 24.'),
    })
    .refine((d) => d.km_empty == null || d.km_total == null || d.km_empty <= d.km_total, {
      message: 'O km vazio não pode ser maior que o km rodado.',
    }),
  maintenanceItem: z.object({
    description,
    cost: positiveMoney,
    interval_km: z.number('Informe a duração em km.').int('Informe a duração em km.').min(1, 'Informe a duração em km.').max(2000000, 'Duração em km inválida.'),
  }),
  settings: z.object({
    car_value: money(0, 'Valor do veículo inválido.'),
    depreciation_pct: z.number('Depreciação inválida.').min(0, 'Depreciação inválida.').max(100, 'Depreciação inválida.'),
    days_off: z
      .array(z.number().int().min(0).max(6), 'Folgas inválidas.')
      .max(6, 'Deixe pelo menos um dia de trabalho na semana.')
      .transform((a) => [...new Set(a)].sort()),
    km_per_day: z.number('Km por dia inválido.').min(0, 'Km por dia inválido.').max(5000, 'Km por dia inválido.'),
    ref_revenue: money(0, 'Faturamento de referência inválido.'),
    ref_fuel: money(0, 'Gasolina de referência inválida.'),
    ref_charge: money(0, 'Recarga de referência inválida.').optional().default(0),
    fuel_type: z.enum(['gasolina', 'etanol'], 'Combustível inválido.').optional().default('gasolina'),
    price_gas: z.number('Preço da gasolina inválido.').min(0, 'Preço da gasolina inválido.').max(100, 'Preço da gasolina inválido.').optional().default(0),
    price_ethanol: z.number('Preço do etanol inválido.').min(0, 'Preço do etanol inválido.').max(100, 'Preço do etanol inválido.').optional().default(0),
    kml_gas: z.number('Consumo com gasolina inválido.').min(0, 'Consumo com gasolina inválido.').max(100, 'Consumo com gasolina inválido.').optional().default(0),
    kml_ethanol: z.number('Consumo com etanol inválido.').min(0, 'Consumo com etanol inválido.').max(100, 'Consumo com etanol inválido.').optional().default(0),
    car_color: z.enum(['azul', 'verde', 'laranja', 'roxo', 'dourado'], 'Cor inválida.').optional().default('azul'),
    car_accessory: z.enum(['nenhum', 'bone', 'oculos', 'antena', 'coroa'], 'Acessório inválido.').optional().default('nenhum'),
  }),
  reserve: z
    .object({
      kind: z.enum(['emergencia', 'ferias', 'ipva', 'seguro', 'impostos', 'objetivo', 'outro'], 'Tipo de reserva inválido.'),
      name: description,
      target_amount: z.number('Valor da meta inválido.').min(0.01, 'Valor da meta inválido.').max(99999999, 'Valor da meta inválido.').nullable().optional(),
      target_date: isoDate.nullable().optional(),
      monthly_amount: z.number('Valor por mês inválido.').min(0.01, 'Valor por mês inválido.').max(9999999, 'Valor por mês inválido.').nullable().optional(),
    })
    .refine((r) => r.monthly_amount != null || (r.target_amount != null && r.target_date != null), {
      message: 'Informe quanto guardar por mês, ou o valor e a data da meta.',
    }),
  reserveMove: z.object({
    amount: z.number('Valor inválido.').refine((v) => v !== 0 && Math.abs(v) <= 99999999, 'Valor inválido.'),
    date: isoDate,
  }),
  credentials: z.object({
    email: z.string('E-mail inválido.').trim().toLowerCase().regex(/^[^@\s]+@[^@\s]+\.[^@\s]+$/, 'E-mail inválido.'),
    password: z
      .string('A senha precisa ter pelo menos 6 caracteres.')
      .min(6, 'A senha precisa ter pelo menos 6 caracteres.')
      .max(200, 'Senha muito longa.'),
  }),
  profession: z.object({
    profession: z.enum(['motorista', 'motoboy'], 'Escolha motorista de aplicativo ou motoboy.'),
    electric: z.boolean('Informe se o veículo é elétrico.').optional(),
    fuel_type: z.enum(['gasolina', 'etanol'], 'Combustível inválido.').optional(),
  }),
  day: z.object({ date: isoDate }),
  billingCheckout: z.object({
    billingType: z.enum(['PIX', 'CREDIT_CARD'], 'Escolha Pix ou cartão de crédito.'),
    name: z.string('Informe seu nome completo.').trim().min(3, 'Informe seu nome completo.').max(100, 'Nome muito longo.').optional(),
    cpfCnpj: z
      .string('CPF inválido.')
      .transform((s) => s.replace(/\D/g, ''))
      .refine(isValidCpfCnpj, 'Confira o CPF: os números não batem.')
      .optional(),
  }),
  range: z.object({ start: isoDate.optional(), end: isoDate.optional() }),
};

// Valida e devolve os dados; em caso de erro lança 400 com a primeira mensagem
export function parse(schema, data) {
  const result = schema.safeParse(data ?? {});
  if (!result.success) throw new HttpError(400, result.error.issues[0]?.message || 'Dados inválidos.');
  return result.data;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (s) => typeof s === 'string' && UUID_RE.test(s);
