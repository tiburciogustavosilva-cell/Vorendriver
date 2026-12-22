import { useState } from 'react';
import { useData } from '../data/DataProvider.jsx';
import { useWords } from '../hooks/useAuth.jsx';
import { useToast } from '../hooks/useToast.jsx';
import { FIXED_CFG, FIXED_INCOME_CFG } from '../lib/entryConfigs.js';
import { useNav } from '../nav/router.jsx';
import Sheet from '../ui/Sheet.jsx';
import { Segmented } from '../ui/Field.jsx';
import CatchUp from './CatchUp.jsx';
import DayForm from './DayForm.jsx';
import EntryForm from './EntryForm.jsx';
import FixedForm from './FixedForm.jsx';
import MaintenanceForm from './MaintenanceForm.jsx';
import ReserveForm, { ReserveMoveForm } from './ReserveForm.jsx';

const LAUNCH = [
  { value: 'dia', label: 'Meu dia' },
  { value: 'gasto', label: 'Gasto' },
  { value: 'ganho', label: 'Ganho' },
];

/**
 * Painel de formulários. Lançar: Meu dia | Gasto | Ganho.
 * em-dia: os dias sem lançamento da semana, todos de uma vez.
 * Também abre os cadastros de Contas e Mais: gasto-fixo, ganho-fixo, reserva, guardar, usar e manutencao.
 */
export default function LaunchSheet({ sheet }) {
  const { closeSheet } = useNav();
  const { announce, refresh, driver } = useData();
  const toast = useToast();
  const w = useWords();
  const { editLog, editItem } = sheet;
  const [tab, setTab] = useState(LAUNCH.some((l) => l.value === sheet.type) ? sheet.type : 'dia');
  const [footer, setFooter] = useState(null);

  // Guardar e usar precisam da reserva: sem ela (ex.: página recarregada), o painel abre em Lançar
  const known = ['em-dia', 'gasto-fixo', 'ganho-fixo', 'reserva', 'manutencao'].includes(sheet.type) || (['guardar', 'usar'].includes(sheet.type) && editItem);
  const type = known ? sheet.type : tab;

  const done = (info) => {
    announce(info);
    closeSheet();
  };
  const finish = (reload) => (msg) => {
    toast(msg, 'ok');
    reload();
    closeSheet();
  };

  const views = {
    dia: () => [editLog ? `Editar dia ${w.inApp}` : 'Lançar', <DayForm key="dia" editLog={editLog} onDone={done} onRemoved={finish(refresh)} setFooter={setFooter} />],
    gasto: () => [editItem ? 'Editar gasto' : 'Lançar', <EntryForm key="gasto" kind="gasto" editItem={editItem} onDone={done} onRemoved={finish(refresh)} setFooter={setFooter} />],
    ganho: () => [editItem ? 'Editar ganho' : 'Lançar', <EntryForm key="ganho" kind="ganho" editItem={editItem} onDone={done} onRemoved={finish(refresh)} setFooter={setFooter} />],
    'em-dia': () => ['Colocar em dia', <CatchUp onDone={done} setFooter={setFooter} />],
    'gasto-fixo': () => [editItem ? 'Editar gasto fixo' : 'Novo gasto fixo', <FixedForm cfg={FIXED_CFG} editItem={editItem} onSaved={finish(refresh)} setFooter={setFooter} />],
    'ganho-fixo': () => [editItem ? 'Editar ganho fixo' : 'Novo ganho fixo', <FixedForm cfg={FIXED_INCOME_CFG} editItem={editItem} onSaved={finish(refresh)} setFooter={setFooter} />],
    reserva: () => [editItem ? 'Editar reserva' : 'Nova reserva', <ReserveForm editItem={editItem} onSaved={finish(driver.reloadReserves)} setFooter={setFooter} />],
    guardar: () => ['Guardar na reserva', <ReserveMoveForm reserve={editItem} sign={1} onSaved={finish(driver.reloadReserves)} setFooter={setFooter} />],
    usar: () => ['Usar da reserva', <ReserveMoveForm reserve={editItem} sign={-1} onSaved={finish(driver.reloadReserves)} setFooter={setFooter} />],
    manutencao: () => ['Novo item de manutenção', <MaintenanceForm onSaved={finish(driver.reloadConfig)} setFooter={setFooter} />],
  };
  const [title, form] = views[type]();

  return (
    <Sheet
      title={title}
      head={
        !known && !editLog && !editItem && (
          <Segmented label="O que você quer lançar?" className="launch-types" value={tab} onChange={setTab} options={LAUNCH} />
        )
      }
      onClose={() => closeSheet()}
      footer={footer}
    >
      {form}
    </Sheet>
  );
}
