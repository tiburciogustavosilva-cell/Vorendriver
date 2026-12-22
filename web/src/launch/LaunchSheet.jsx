import { useState } from 'react';
import { useData } from '../data/DataProvider.jsx';
import { useNav } from '../nav/router.jsx';
import Sheet from '../ui/Sheet.jsx';
import { Segmented } from '../ui/Field.jsx';
import DayForm from './DayForm.jsx';
import EntryForm from './EntryForm.jsx';

const TITLES = { dia: 'Lançar', gasto: 'Lançar', ganho: 'Lançar' };
const EDIT_TITLES = { dia: 'Editar dia na Uber', gasto: 'Editar gasto', ganho: 'Editar ganho' };

/** Painel "Lançar": Meu dia | Gasto | Ganho. Abre já em "Meu dia". */
export default function LaunchSheet({ sheet }) {
  const { closeSheet } = useNav();
  const { announce } = useData();
  const editing = Boolean(sheet.editLog || sheet.editItem);
  const [type, setType] = useState(sheet.type || 'dia');
  const [footer, setFooter] = useState(null);

  const done = (info) => {
    announce(info);
    closeSheet();
  };

  return (
    <Sheet title={editing ? EDIT_TITLES[type] : TITLES[type]} onClose={() => closeSheet()} footer={footer} className="launch-sheet">
      {!editing && (
        <Segmented
          label="O que você quer lançar?"
          className="launch-types"
          value={type}
          onChange={setType}
          options={[
            { value: 'dia', label: 'Meu dia' },
            { value: 'gasto', label: 'Gasto' },
            { value: 'ganho', label: 'Ganho' },
          ]}
        />
      )}
      {type === 'dia' ? (
        <DayForm key="dia" editLog={sheet.editLog} onDone={done} setFooter={setFooter} />
      ) : (
        <EntryForm key={type} kind={type} editItem={sheet.editItem} onDone={done} setFooter={setFooter} />
      )}
    </Sheet>
  );
}
