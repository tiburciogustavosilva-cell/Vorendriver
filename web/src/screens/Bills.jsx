import { FIXED_CFG, FIXED_INCOME_CFG } from '../lib/entryConfigs.js';
import { useData } from '../data/DataProvider.jsx';
import { useNav } from '../nav/router.jsx';
import { Segmented } from '../ui/Field.jsx';
import { Skeleton } from '../ui/States.jsx';
import BillsTab from '../components/BillsTab.jsx';
import RecurringList from '../components/RecurringList.jsx';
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
  // Liga/desliga na hora; "saved" recarrega a meta depois que a API confirma
  const toggled = (key) => (id, active, saved) => {
    setData((d) => ({ ...d, [key]: d[key].map((x) => (x.id === id ? { ...x, active } : x)) }));
    if (saved) refresh();
  };

  return (
    <div className="app-screen">
      <Segmented label="Parte de Contas" className="screen-tabs" options={PARTS} value={nav.parte} onChange={(p) => go({ tela: 'contas', parte: p })} />
      {!goal ? (
        <Skeleton rows={3} tall />
      ) : nav.parte === 'vencer' ? (
        <BillsTab goal={goal} alerts={alerts} />
      ) : nav.parte === 'fixos' ? (
        <div className="duo">
          <RecurringList title="Gastos fixos" type="gasto-fixo" cfg={FIXED_CFG} items={data.fixed} onToggled={toggled('fixed')} />
          <RecurringList title="Ganhos fixos" type="ganho-fixo" cfg={FIXED_INCOME_CFG} items={data.fixedIncome} onToggled={toggled('fixedIncome')} />
        </div>
      ) : (
        <ReservesTab driver={driver} goal={goal} />
      )}
    </div>
  );
}
