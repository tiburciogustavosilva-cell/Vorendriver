import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { fmt, parseISODate, toISODate } from '../lib/format.js';
import { maintenanceRatePerKm } from '../lib/driver.js';
import { billAlerts, computeDynamicGoal } from '../lib/uberGoal.js';
import { todayProfit } from '../lib/carState.js';
import { pendingDays } from '../lib/quick.js';
import { useAuth } from '../hooks/useAuth.jsx';
import { useDriverData } from '../hooks/useDriverData.js';
import { useMonthData } from '../hooks/useMonthData.js';
import { useToast } from '../hooks/useToast.jsx';
import { useNav } from '../nav/router.jsx';

const DataContext = createContext(null);

const ym = (d) => ({ year: d.getFullYear(), month: d.getMonth() });

/**
 * Dados do mês ATUAL, sempre carregados: alimentam o Início, Contas e o Lançar.
 * (Resultados carrega à parte o mês que a pessoa escolher.)
 */
export function DataProvider({ children }) {
  const toast = useToast();
  const electric = Boolean(useAuth().user?.electric);
  const { go } = useNav();
  // Não repete o mesmo aviso de erro enquanto as novas tentativas automáticas falham
  const lastError = useRef({ msg: '', at: 0 });
  const onError = useCallback(
    (msg) => {
      const now = Date.now();
      if (lastError.current.msg === msg && now - lastError.current.at < 60000) return;
      lastError.current = { msg, at: now };
      toast(msg, 'error');
    },
    [toast]
  );

  // Vira o dia com o app aberto: recarrega tudo para a meta ser a do novo dia
  const [todayIso, setTodayIso] = useState(() => toISODate(new Date()));
  const [{ year, month }, setYm] = useState(() => ym(new Date()));
  const month$ = useMonthData(year, month, onError);
  const { data, setData, reload, version } = month$;
  const driver = useDriverData(year, month, version, onError);
  const [refreshKey, setRefreshKey] = useState(0); // avisa Resultados (outro mês) para recarregar

  // Falha ao carregar (API reiniciando, sem internet…): mostra o erro e tenta de novo sozinho
  const loadError = month$.error || driver.error || null;
  const { retry: retryDriver } = driver;
  const retryLoad = useCallback(() => {
    if (month$.error) reload();
    retryDriver();
  }, [month$.error, reload, retryDriver]);
  const failures = useRef(0);
  useEffect(() => {
    if (!loadError) {
      failures.current = 0;
      return;
    }
    // 2 s, 4 s, 8 s… até 30 s entre as tentativas; e na hora em que a internet volta
    const wait = Math.min(30000, 2000 * 2 ** failures.current++);
    const timer = setTimeout(retryLoad, wait);
    window.addEventListener('online', retryLoad);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('online', retryLoad);
    };
  }, [loadError, retryLoad]);

  useEffect(() => {
    const check = () => {
      const now = new Date();
      const iso = toISODate(now);
      setTodayIso((prev) => {
        if (prev === iso) return prev;
        setYm(ym(now));
        reload();
        return iso;
      });
    };
    const timer = setInterval(check, 60000);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, [reload]);

  const goalInputs = useMemo(
    () => ({
      data,
      recent: driver.recent,
      monthLogs: driver.monthLogs,
      settings: driver.settings,
      maintItems: driver.maintItems,
      reserves: driver.reserves,
      reserveMoves: driver.reserveMoves,
      skipped: driver.stats?.skipped,
      electric,
    }),
    [electric, data, driver.recent, driver.monthLogs, driver.settings, driver.maintItems, driver.reserves, driver.reserveMoves, driver.stats]
  );
  const goal = useMemo(
    () => (driver.loaded && version > 0 ? computeDynamicGoal(goalInputs) : null),
    // todayIso: a meta é do dia; muda quando vira o dia
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [driver.loaded, version, goalInputs, todayIso]
  );
  const alerts = useMemo(() => (goal ? billAlerts(goal) : []), [goal]);
  const todayLog = useMemo(() => driver.monthLogs.find((l) => l.date === todayIso) || null, [driver.monthLogs, todayIso]);

  // Dias de trabalho da última semana ainda sem faturamento
  const pending = useMemo(
    () => (goal ? pendingDays({ recent: driver.recent, daysOff: goal.daysOff, todayIso }) : []),
    [goal, driver.recent, todayIso]
  );

  const refresh = useCallback(() => {
    reload();
    setRefreshKey((k) => k + 1);
  }, [reload]);

  // "Não rodei" pelo botão da notificação: o service worker já gravou, falta atualizar a tela
  useEffect(() => {
    const onMessage = (e) => e.data?.type === 'reload' && refresh();
    navigator.serviceWorker?.addEventListener('message', onMessage);
    return () => navigator.serviceWorker?.removeEventListener('message', onMessage);
  }, [refresh]);

  // Depois de salvar: espera os dados novos e mostra o lucro do dia e quanto falta para a meta
  const [announcing, setAnnouncing] = useState(null);
  const [saved, setSaved] = useState(null); // data do último lançamento salvo: Resultados mostra o mês dele
  const announce = useCallback(
    (info) => {
      const p = { ...info, from: version };
      setAnnouncing(p);
      if (info.date) setSaved({ date: info.date });
      refresh();
    },
    [version, refresh]
  );

  useEffect(() => {
    if (!announcing || version <= announcing.from || driver.syncedVersion !== version || !goal) return;
    setAnnouncing(null);
    const p = announcing;
    const rate = maintenanceRatePerKm(driver.maintItems);
    let profitText;
    if (p.day) {
      const profit = p.day.amount - (p.day.fuel || 0) - (p.day.km_total || 0) * rate;
      const dm = parseISODate(p.day.date).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
      profitText = p.day.date === todayIso ? `Lucro de hoje: ${fmt(profit)}` : `Lucro do dia ${dm}: ${fmt(profit)}`;
    } else {
      profitText = `Lucro de hoje: ${fmt(todayProfit({ data, monthLogs: driver.monthLogs, maintItems: driver.maintItems }).profit)}`;
    }
    const left = goal.meta - goal.todayRevenue;
    const status = goal.todayOff
      ? goal.todaySkipped ? 'hoje está sem meta' : 'hoje é folga, sem meta'
      : left > 0.005
        ? `faltam ${fmt(left)} para a meta`
        : `você passou ${fmt(-left)} da meta`;
    const actions = p.plain ? [] : [{ label: 'Ver resultado', onClick: () => go({ tela: 'resultados', parte: 'resumo' }) }];
    if (p.undo)
      actions.push({
        label: 'Desfazer',
        onClick: async () => {
          try {
            await p.undo();
            toast('Pronto, desfeito.', 'ok');
          } catch (err) {
            toast('Não deu para desfazer: ' + err.message, 'error');
          }
          refresh();
        },
      });
    // plain: só o título, sem lucro nem meta ("Não rodei" e Colocar em dia)
    toast(p.plain ? p.title : `${p.title} ${profitText} · ${status}.`, 'ok', { duration: 8000, actions });
  }, [announcing, version, driver.syncedVersion, driver.maintItems, driver.monthLogs, goal, data, todayIso, toast, go, refresh]);

  const value = {
    year, month, todayIso, data, setData, reload, version, driver, goal, goalInputs, alerts, todayLog, pending, refresh, refreshKey, announce, saved,
    loadError, retryLoad,
  };
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export const useData = () => useContext(DataContext);
