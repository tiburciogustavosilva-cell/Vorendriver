import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api/client.js';
import { monthRange, toISODate } from '../lib/format.js';

const DEFAULT_SETTINGS = {
  car_value: 0, depreciation_pct: 10, days_off: [], km_per_day: 150, ref_revenue: 290, ref_fuel: 90, ref_charge: 0,
  fuel_type: 'gasolina', price_gas: 0, price_ethanol: 0, kml_gas: 0, kml_ethanol: 0,
  car_color: 'azul', car_accessory: 'nenhum',
};
const EMPTY_RECENT = { logs: [], incomes: [], daily: [] };

// Dados do motorista: configurações, itens de manutenção, dias rodados do mês selecionado
// e os últimos 30 dias (sem hoje) para calcular o ritmo recente.
// version muda sempre que os lançamentos do mês recarregam.
export function useDriverData(year, month, version, onError) {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [maintItems, setMaintItems] = useState([]);
  const [monthLogs, setMonthLogs] = useState([]);
  const [recent, setRecent] = useState(EMPTY_RECENT);
  const [reserves, setReserves] = useState([]);
  const [reserveMoves, setReserveMoves] = useState([]);
  const [stats, setStats] = useState(null); // sequência, recompensas e resumo semanal
  const [syncedVersion, setSyncedVersion] = useState(-1); // versão dos lançamentos que já está refletida aqui
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(null); // falha da carga principal (dias rodados + sequência)
  const [attempt, setAttempt] = useState(0); // muda para tentar a carga de novo
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  const reloadConfig = useCallback(async () => {
    try {
      const [s, items] = await Promise.all([api.settings.get(), api.maintenanceItems.list()]);
      setSettings(s);
      setMaintItems(items);
    } catch (err) {
      if (err.status !== 401) onErrorRef.current?.('Erro ao carregar configurações: ' + err.message);
    }
  }, []);

  // Reservas pessoais e os movimentos do mês atual (o que foi guardado sai do saldo disponível)
  const reloadReserves = useCallback(async () => {
    const today = new Date();
    try {
      const [list, moves] = await Promise.all([
        api.reserves.list(),
        api.reserves.moves(monthRange(today.getFullYear(), today.getMonth())),
      ]);
      setReserves(list);
      setReserveMoves(moves);
    } catch (err) {
      if (err.status !== 401) onErrorRef.current?.('Erro ao carregar reservas: ' + err.message);
    }
  }, []);

  useEffect(() => {
    reloadConfig();
    reloadReserves();
  }, [reloadConfig, reloadReserves]);

  useEffect(() => {
    let cancelled = false;
    const today = new Date();
    const recentRange = {
      start: toISODate(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 30)),
      end: toISODate(today), // sem hoje
    };
    Promise.all([
      api.uber.listDays(monthRange(year, month)),
      api.uber.listDays(recentRange),
      api.incomes.list(recentRange),
      api.dailyExpenses.list(recentRange),
      api.stats(),
    ])
      .then(([logs, rLogs, rIncomes, rDaily, s]) => {
        if (cancelled) return;
        setMonthLogs(logs);
        setRecent({ logs: rLogs, incomes: rIncomes, daily: rDaily });
        setStats(s);
        setSyncedVersion(version);
        setLoaded(true);
        setError(null);
      })
      .catch((err) => {
        if (cancelled || err.status === 401) return;
        setError({ message: err.message }); // objeto novo a cada falha: agenda outra tentativa
        onErrorRef.current?.('Erro ao carregar dias rodados: ' + err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [year, month, version, attempt]);

  // Tenta de novo tudo o que esta parte carrega (usado depois de uma falha)
  const retry = useCallback(() => {
    reloadConfig();
    reloadReserves();
    setAttempt((a) => a + 1);
  }, [reloadConfig, reloadReserves]);

  return {
    settings, setSettings, maintItems, monthLogs, recent, loaded, reloadConfig, reserves, reserveMoves, reloadReserves,
    stats, syncedVersion, error, retry,
  };
}
