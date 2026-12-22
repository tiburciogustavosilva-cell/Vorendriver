import { parseISODate, toISODate } from '../lib/format.js';
import { useWords } from '../hooks/useAuth.jsx';
import Icon from '../nav/Icon.jsx';
import { Segmented } from '../ui/Field.jsx';

export const OFFLINE_MSG =
  'Sem internet: este lançamento ainda não foi salvo. O rascunho está guardado neste aparelho; toque em Salvar quando a conexão voltar.';

export const isNetworkError = (err) => !navigator.onLine || /conectar/i.test(err?.message || '');

const shift = (days) => {
  const t = new Date();
  return toISODate(new Date(t.getFullYear(), t.getMonth(), t.getDate() + days));
};
export const nextIso = (iso) => {
  const d = parseISODate(iso);
  return toISODate(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1));
};

// Hoje | Ontem | Outra data
export const dateFromChoice = (when, other) => (when === 'hoje' ? shift(0) : when === 'ontem' ? shift(-1) : other || '');
export function choiceFromDate(iso) {
  if (iso === shift(0)) return { when: 'hoje', other: '' };
  if (iso === shift(-1)) return { when: 'ontem', other: '' };
  return { when: 'outra', other: iso };
}

export function DateChoice({ id, when, other, onWhen, onOther, ...aria }) {
  return (
    <div className="date-choice">
      <Segmented
        label="Data"
        value={when}
        onChange={(v) => {
          onWhen(v);
          if (v === 'outra' && !other) onOther(shift(-2));
        }}
        options={[
          { value: 'hoje', label: 'Hoje' },
          { value: 'ontem', label: 'Ontem' },
          { value: 'outra', label: 'Outra' },
        ]}
      />
      {when === 'outra' && (
        <input id={id} type="date" max={shift(0)} value={other} onChange={(e) => onOther(e.target.value)} {...aria} />
      )}
    </div>
  );
}

/** Categorias em botões com ícone. */
export function CategoryChips({ options, value, onChange }) {
  const w = useWords();
  return (
    <div className="chip-grid">
      {options.map((c) => (
        <button key={c.name} type="button" className={`chip ${value === c.name ? 'on' : ''}`} aria-pressed={value === c.name} onClick={() => onChange(c.name)}>
          <Icon name={w.icon(c.name)} size={22} weight="duotone" />
          <span>{w.label(c.name)}</span>
        </button>
      ))}
    </div>
  );
}

/** Rodapé do painel: Salvar e, na edição, Excluir. */
export function SheetActions({ label, busy, disabled, onSave, onDelete }) {
  return (
    <div className="sheet-actions">
      {onDelete && (
        <button type="button" className="btn ghost danger-text" disabled={busy} onClick={onDelete}>
          <Icon name="trash" size={20} />
          Excluir
        </button>
      )}
      <button type="button" className="btn primary" disabled={busy || disabled} onClick={onSave}>
        {busy ? 'Salvando…' : label}
      </button>
    </div>
  );
}
