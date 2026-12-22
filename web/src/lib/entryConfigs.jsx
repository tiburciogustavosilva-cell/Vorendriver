// Configuração das listas de lançamentos (textos, campos e API de cada tipo)
import { api } from '../api/client.js';
import { CATEGORIES, INCOME_CATEGORIES } from './categories.js';
import { fmt } from './format.js';

export const DAILY_CFG = {
  api: api.dailyExpenses,
  dateField: 'spent_on',
  categories: CATEGORIES,
  defaultCategory: 'Alimentação',
  placeholder: 'Ex: Almoço, gasolina...',
  addLabel: 'Adicionar gasto',
  savedMsg: 'Gasto adicionado!',
  updatedMsg: 'Gasto atualizado!',
  deletedMsg: 'Gasto excluído.',
  confirmText: (item) => `Excluir "${item.description}" (${fmt(item.amount)})?`,
  emptyText: (
    <>
      Nenhum gasto lançado neste mês.
      <br />
      Use o formulário acima para adicionar.
    </>
  ),
};

export const INCOME_CFG = {
  api: api.incomes,
  dateField: 'received_on',
  categories: INCOME_CATEGORIES,
  defaultCategory: 'Salário',
  placeholder: 'Ex: Salário, freela...',
  addLabel: 'Adicionar ganho',
  savedMsg: 'Ganho adicionado!',
  updatedMsg: 'Ganho atualizado!',
  deletedMsg: 'Ganho excluído.',
  confirmText: (item) => `Excluir o ganho "${item.description}" (${fmt(item.amount)})?`,
  emptyText: (
    <>
      Nenhum ganho lançado neste mês.
      <br />
      Ex: salário, freela, vendas...
    </>
  ),
  positive: true,
};

export const FIXED_CFG = {
  api: api.fixedExpenses,
  dayField: 'due_day',
  dayLabel: 'Dia do vencimento',
  dayText: 'vence dia',
  dayInvalidMsg: 'O dia de vencimento deve ser entre 1 e 31.',
  categories: CATEGORIES,
  defaultCategory: 'Moradia',
  placeholder: 'Ex: Aluguel, internet...',
  addLabel: 'Adicionar gasto fixo',
  savedMsg: 'Gasto fixo adicionado!',
  updatedMsg: 'Gasto fixo atualizado!',
  deletedMsg: 'Gasto fixo excluído.',
  confirmText: (item) => `Excluir o gasto fixo "${item.description}"?\nDica: você pode apenas desativá-lo para manter o registro.`,
  emptyText: (
    <>
      Nenhum gasto fixo cadastrado.
      <br />
      Ex: aluguel, internet, academia...
    </>
  ),
  hint: 'Gastos fixos ativos entram no total de todos os meses. Desative um gasto para ele parar de contar.',
};

export const FIXED_INCOME_CFG = {
  api: api.fixedIncomes,
  dayField: 'receive_day',
  dayLabel: 'Dia do recebimento',
  dayText: 'recebe dia',
  dayInvalidMsg: 'O dia do recebimento deve ser entre 1 e 31.',
  categories: INCOME_CATEGORIES,
  defaultCategory: 'Salário',
  placeholder: 'Ex: Salário, aluguel recebido...',
  addLabel: 'Adicionar ganho fixo',
  savedMsg: 'Ganho fixo adicionado!',
  updatedMsg: 'Ganho fixo atualizado!',
  deletedMsg: 'Ganho fixo excluído.',
  confirmText: (item) => `Excluir o ganho fixo "${item.description}"?\nDica: você pode apenas desativá-lo para manter o registro.`,
  emptyText: (
    <>
      Nenhum ganho fixo cadastrado.
      <br />
      Ex: salário, aluguel recebido, pensão...
    </>
  ),
  hint: 'Ganhos fixos ativos entram nos ganhos de todos os meses. Desative um ganho para ele parar de contar.',
  positive: true,
};
