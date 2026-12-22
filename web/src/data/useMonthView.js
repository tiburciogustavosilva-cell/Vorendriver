import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client.js';
import { monthRange } from '../lib/format.js';
import { useData } from './DataProvider.jsx';

/**
 * Dados de um mês para Resultados. Se for o mês atual, usa o que já está carregado;
 * se for outro, busca à parte (e recarrega quando algo é salvo).
 */
export function useMonthView(year, month) {
  const cur = useData();
  const isCurrent = cur.year === year && cur.month === month;
  const [other, setOther] = useState({ key: null, data: null, logs: [], version: 0 });
  const key = `${year}-${month}`;
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    if (isCurrent) return;
    let alive = true;
    setError('');
    const range = monthRange(year, month);
    Promise.all([
      api.fixedExpenses.list(),
      api.dailyExpenses.list(range),
      api.incomes.list(range),
      api.fixedIncomes.list(),
      api.uber.listDays(range),
    ])
      .then(([fixed, daily, income, fixedIncome, logs]) => {
        if (alive) setOther((o) => ({ key, data: { fixed, daily, income, fixedIncome }, logs, version: o.version + 1 }));
      })
      .catch((err) => alive && setError(err.message));
    return () => {
      alive = false;
    };
  }, [isCurrent, year, month, key, cur.refreshKey, attempt]);

  if (isCurrent) return { data: cur.data, logs: cur.driver.monthLogs, version: cur.version, loading: cur.version === 0, error: '', retry, isCurrent };
  const ready = other.key === key && other.data;
  return {
    data: ready ? other.data : { fixed: [], daily: [], income: [], fixedIncome: [] },
    logs: ready ? other.logs : [],
    version: other.version,
    loading: !ready,
    error: ready ? '' : error,
    retry,
    isCurrent,
  };
}
