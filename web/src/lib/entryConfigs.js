// Gastos e ganhos fixos: textos, campos e API de cada tipo
import { api } from '../api/client.js';
import { CATEGORIES, INCOME_CATEGORIES } from './categories.js';

export const FIXED_CFG = {
  api: api.fixedExpenses,
  dayField: 'due_day',
  dayLabel: 'Dia do vencimento',
  dayText: 'vence dia',
  dayHint: 'Com o dia, a conta entra na agenda e nos avisos.',
  dayInvalidMsg: 'O dia de vencimento deve ser entre 1 e 31.',
  categories: CATEGORIES,
  defaultCategory: 'Moradia',
  placeholder: 'Ex.: Aluguel, internet...',
  addLabel: 'Adicionar gasto fixo',
  savedMsg: 'Gasto fixo adicionado!',
  updatedMsg: 'Gasto fixo atualizado!',
  deletedMsg: 'Gasto fixo excluído.',
  emptyTitle: 'Nenhum gasto fixo cadastrado',
  emptyText: 'Ex.: aluguel, internet, academia...',
  hint: 'Gastos fixos ativos entram no total de todos os meses. Desative um gasto para ele parar de contar.',
};

export const FIXED_INCOME_CFG = {
  api: api.fixedIncomes,
  dayField: 'receive_day',
  dayLabel: 'Dia do recebimento',
  dayText: 'recebe dia',
  dayHint: 'Com o dia, o ganho entra na agenda.',
  dayInvalidMsg: 'O dia do recebimento deve ser entre 1 e 31.',
  categories: INCOME_CATEGORIES,
  defaultCategory: 'Salário',
  placeholder: 'Ex.: Salário, aluguel recebido...',
  addLabel: 'Adicionar ganho fixo',
  savedMsg: 'Ganho fixo adicionado!',
  updatedMsg: 'Ganho fixo atualizado!',
  deletedMsg: 'Ganho fixo excluído.',
  emptyTitle: 'Nenhum ganho fixo cadastrado',
  emptyText: 'Ex.: salário, aluguel recebido, pensão...',
  hint: 'Ganhos fixos ativos entram nos ganhos de todos os meses. Desative um ganho para ele parar de contar.',
  positive: true,
};
