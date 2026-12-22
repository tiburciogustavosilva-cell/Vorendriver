import { useMemo } from 'react';
import { computeCarState } from '../lib/carState.js';
import { useData } from './DataProvider.jsx';

/** Humor e mensagem do veículo agora: { state, message, why, sub }. null enquanto os dados carregam. */
export function useCar() {
  const { goal, data, driver } = useData();
  const { recent, monthLogs, maintItems, stats } = driver;
  const hasHistory = Boolean(stats?.hasLaunch);
  return useMemo(
    () => goal && computeCarState({ goal, data, recent, monthLogs, maintItems, hasHistory }),
    [goal, data, recent, monthLogs, maintItems, hasHistory]
  );
}
