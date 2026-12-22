import { useEffect, useRef, useState } from 'react';
import { monthLabel } from '../lib/format.js';
import { DAILY_CFG, INCOME_CFG } from '../lib/entryConfigs.jsx';
import { useData } from '../data/DataProvider.jsx';
import { useMonthView } from '../data/useMonthView.js';
import { useNav } from '../nav/router.jsx';
import Icon from '../nav/Icon.jsx';
import { Segmented } from '../ui/Field.jsx';
import SummaryCards from '../components/SummaryCards.jsx';
import DriverStats from '../components/DriverStats.jsx';
import DatedEntryTab from '../components/DatedEntryTab.jsx';
import Reports from '../components/Reports.jsx';
import CategoryPanel from '../components/CategoryPanel.jsx';
import WeeklySummary from '../components/home/WeeklySummary.jsx';

const PARTS = [
  { value: 'resumo', label: 'Resumo' },
  { value: 'lancamentos', label: 'Lançamentos' },
  { value: 'graficos', label: 'Gráficos' },
];

// O mês escolhido em Resultados fica guardado enquanto o app está aberto
let lastYm = null;

/** Resultados: o único lugar com seletor de mês. Resumo, lançamentos e gráficos. */
export default function Results() {
  const { nav, go } = useNav();
  const cur = useData();
  const [ym, setYm] = useState(() => lastYm || { year: cur.year, month: cur.month });
  lastYm = ym;
  const view = useMonthView(ym.year, ym.month);
  const weeklyRef = useRef();
  const part = nav.parte;

  useEffect(() => {
    if (nav.foco === 'semana' && part === 'resumo') {
      setYm({ year: cur.year, month: cur.month });
      setTimeout(() => weeklyRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150);
    }
  }, [nav.foco, part, cur.year, cur.month]);

  const changeMonth = (delta) => {
    const d = new Date(ym.year, ym.month + delta, 1);
    setYm({ year: d.getFullYear(), month: d.getMonth() });
  };
  // Lançamento salvo com data em outro mês: mostra aquele mês
  const afterSave = (iso) => {
    cur.refresh();
    if (iso) {
      const [y, m] = iso.split('-').map(Number);
      if (y !== ym.year || m - 1 !== ym.month) setYm({ year: y, month: m - 1 });
    }
  };

  return (
    <div className="app-screen">
      <div className="month-picker" role="group" aria-label="Mês">
        <button type="button" className="icon-btn" onClick={() => changeMonth(-1)} aria-label="Mês anterior">
          <Icon name="left" />
        </button>
        <strong aria-live="polite">{monthLabel(ym.year, ym.month)}</strong>
        <button type="button" className="icon-btn" onClick={() => changeMonth(1)} aria-label="Próximo mês">
          <Icon name="right" />
        </button>
      </div>
      <Segmented label="Parte de Resultados" className="screen-tabs" options={PARTS} value={part} onChange={(p) => go({ tela: 'resultados', parte: p })} />

      {view.loading ? (
        <div className="tile skeleton" aria-busy="true" />
      ) : part === 'resumo' ? (
        <>
          <SummaryCards data={view.data} year={ym.year} month={ym.month} />
          <section className="panel">
            <DriverStats
              logs={view.logs}
              data={view.data}
              settings={cur.driver.settings}
              maintItems={cur.driver.maintItems}
              year={ym.year}
              month={ym.month}
              onDeleted={() => cur.refresh()}
            />
          </section>
          {view.isCurrent && cur.driver.stats?.weeks && (
            <section className="panel" ref={weeklyRef} id="resumo-semana">
              <h2 className="panel-title">📊 Resumo da semana</h2>
              <WeeklySummary weeks={cur.driver.stats.weeks} />
            </section>
          )}
        </>
      ) : part === 'lancamentos' ? (
        <>
          <section className="panel">
            <h2 className="panel-title">Gastos</h2>
            <DatedEntryTab cfg={DAILY_CFG} items={view.data.daily} year={ym.year} month={ym.month} onSaved={afterSave} onDeleted={() => cur.refresh()} />
          </section>
          <section className="panel">
            <h2 className="panel-title">Ganhos</h2>
            <DatedEntryTab cfg={INCOME_CFG} items={view.data.income} year={ym.year} month={ym.month} onSaved={afterSave} onDeleted={() => cur.refresh()} />
          </section>
        </>
      ) : (
        <>
          <section className="panel">
            <Reports active data={view.data} year={ym.year} month={ym.month} version={view.version} />
          </section>
          <CategoryPanel data={view.data} />
        </>
      )}
    </div>
  );
}
