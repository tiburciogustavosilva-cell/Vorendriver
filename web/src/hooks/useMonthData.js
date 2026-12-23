import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api/client.js';
import { monthRange } from '../lib/format.js';

const EMPTY = { fixed: [], daily: [], income: [], fixedIncome: [] };

// Carrega os lançamentos do mês selecionado (equivale ao antigo loadAll)
export function useMonthData(year, month, onError) {
  const [data, setData] = useState(EMPTY);
  const [error, setError] = useState(null); // mensagem da última falha (null quando carregou)
  const [version, setVersion] = useState(0); // muda a cada carga concluída
  const token = useRef(0);
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  const reload = useCallback(async () => {
    const my = ++token.current;
    const { start, end } = monthRange(year, month);
    try {
      const [fixed, daily, income, fixedIncome] = await Promise.all([
        api.fixedExpenses.list(),
        api.dailyExpenses.list({ start, end }),
        api.incomes.list({ start, end }),
        api.fixedIncomes.list(),
      ]);
      if (my !== token.current) return; // chegou uma carga mais nova
      setData({ fixed, daily, income, fixedIncome });
      setError(null);
      setVersion((v) => v + 1);
    } catch (err) {
      if (my !== token.current || err.status === 401) return;
      console.error(err);
      setError({ message: err.message }); // objeto novo a cada falha: agenda outra tentativa
      onErrorRef.current?.('Erro ao carregar dados: ' + err.message);
    }
  }, [year, month]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { data, setData, reload, version, error };
}
