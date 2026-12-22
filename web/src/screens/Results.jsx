import { useEffect, useMemo, useRef, useState } from 'react';
import { parseISODate } from '../lib/format.js';
import { isInPeriod, periodOf, periodSpan } from '../lib/period.js';
import { useData } from '../data/DataProvider.jsx';
import { usePeriodView } from '../data/usePeriodView.js';
import { useNav } from '../nav/router.jsx';
import Icon from '../nav/Icon.jsx';
import { Segmented } from '../ui/Field.jsx';
import { ErrorState, Skeleton } from '../ui/States.jsx';
import PeriodPicker from '../components/PeriodPicker.jsx';
import SummaryCards from '../components/SummaryCards.jsx';
import DriverStats from '../components/DriverStats.jsx';
import EntriesList from '../components/EntriesList.jsx';
import Reports from '../components/Reports.jsx';
import WeeklySummary from '../components/home/WeeklySummary.jsx';

const PARTS = [
  { value: 'resumo', label: 'Resumo' },
  { value: 'lancamentos', label: 'Lançamentos' },
  { value: 'graficos', label: 'Gráficos' },
];

// O período escolhido em Resultados fica guardado enquanto o app está aberto
let lastPeriod = null;

/** Resultados: o único lugar com seletor de período. Resumo, lançamentos e gráficos. */
export default function Results() {
  const { nav, go } = useNav();
  const cur = useData();
  const [period, setPeriod] = useState(() => lastPeriod || periodOf('mes'));
  lastPeriod = period;
  const view = usePeriodView(period);
  const span = useMemo(() => periodSpan(period, view.data), [period, view.data]);
  const weeklyRef = useRef();
  const part = nav.parte;

  useEffect(() => {
    if (nav.foco === 'semana' && part === 'resumo') {
      setPeriod(periodOf('mes'));
      setTimeout(() => weeklyRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150);
    }
  }, [nav.foco, part]);

  // Lançamento salvo com data fora do período: mostra o mês dele
  const seen = useRef(cur.saved);
  useEffect(() => {
    if (!cur.saved || cur.saved === seen.current) return;
    seen.current = cur.saved;
    const { date } = cur.saved;
    setPeriod((p) => (isInPeriod(date, p) ? p : periodOf('mes', parseISODate(date))));
  }, [cur.saved]);

  return (
    <div className="app-screen">
      <PeriodPicker period={period} onChange={setPeriod} />
      <Segmented label="Parte de Resultados" className="screen-tabs" options={PARTS} value={part} onChange={(p) => go({ tela: 'resultados', parte: p })} />

      {view.error ? (
        <ErrorState text={view.error} onRetry={view.retry} />
      ) : view.loading ? (
        <Skeleton rows={3} tall />
      ) : part === 'resumo' ? (
        <>
          <SummaryCards data={view.data} period={period} span={span} />
          <DriverStats
            logs={view.logs}
            data={view.data}
            settings={cur.driver.settings}
            maintItems={cur.driver.maintItems}
            period={period}
            span={span}
          />
          {view.isCurrent && cur.driver.stats?.weeks && (
            <section className="tile" ref={weeklyRef} id="resumo-semana">
              <h2 className="tile-title">Semana passada</h2>
              <WeeklySummary weeks={cur.driver.stats.weeks} />
            </section>
          )}
        </>
      ) : part === 'lancamentos' ? (
        <EntriesList data={view.data} logs={view.logs} isMonth={period.kind === 'mes'} />
      ) : (
        <Reports data={view.data} period={period} span={span} version={view.version} />
      )}
    </div>
  );
}
