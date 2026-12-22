import { FIXED_CFG, FIXED_INCOME_CFG } from '../lib/entryConfigs.jsx';
import { useData } from '../data/DataProvider.jsx';
import { useNav } from '../nav/router.jsx';
import { Segmented } from '../ui/Field.jsx';
import BillsTab from '../components/BillsTab.jsx';
import RecurringEntryTab from '../components/RecurringEntryTab.jsx';
import ReservesTab from '../components/ReservesTab.jsx';

const PARTS = [
  { value: 'vencer', label: 'A vencer' },
  { value: 'fixos', label: 'Fixos' },
  { value: 'reservas', label: 'Reservas' },
];

/** Contas: a vencer nos próximos 30 dias, gastos e ganhos fixos, reservas. Sempre o mês atual. */
export default function Bills() {
  const { nav, go } = useNav();
  const { goal, alerts, data, setData, driver, refresh } = useData();
  const toggled = (key) => (id, active) => {
    setData((d) => ({ ...d, [key]: d[key].map((x) => (x.id === id ? { ...x, active } : x)) }));
    refresh();
  };

  return (
    <div className="app-screen">
      <Segmented label="Parte de Contas" className="screen-tabs" options={PARTS} value={nav.parte} onChange={(p) => go({ tela: 'contas', parte: p })} />
      {nav.parte === 'vencer' &&
        (goal ? (
          <section className="panel">
            <BillsTab goal={goal} alerts={alerts} />
          </section>
        ) : (
          <div className="tile skeleton" aria-busy="true" />
        ))}
      {nav.parte === 'fixos' && (
        <>
          <section className="panel">
            <h2 className="panel-title">Gastos fixos</h2>
            <RecurringEntryTab cfg={FIXED_CFG} items={data.fixed} onSaved={refresh} onToggled={toggled('fixed')} />
          </section>
          <section className="panel">
            <h2 className="panel-title">Ganhos fixos</h2>
            <RecurringEntryTab cfg={FIXED_INCOME_CFG} items={data.fixedIncome} onSaved={refresh} onToggled={toggled('fixedIncome')} />
          </section>
        </>
      )}
      {nav.parte === 'reservas' && (
        <section className="panel">
          <ReservesTab driver={driver} goal={goal} data={data} />
        </section>
      )}
    </div>
  );
}
