import { useEffect, useRef, useState } from 'react';
import { parseISODate, toISODate } from '../lib/format.js';
import { keepDate, keptDate } from '../lib/quick.js';
import { useWords } from '../hooks/useAuth.jsx';
import Icon from '../nav/Icon.jsx';
import { Segmented } from '../ui/Field.jsx';
import NumPad, { TOUCH } from '../ui/NumPad.jsx';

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

// Lançamento novo: abre na "Outra data" do último salvo, se foi há pouco; senão, em Hoje
export const startChoice = () => choiceFromDate(keptDate() || shift(0));
export const keepChoice = ({ when, other }) => keepDate(when === 'outra' ? other : null);

// Um rascunho de "Hoje" aberto em outro dia continua valendo para o dia em que foi escrito
export function restoreDraftDate(saved) {
  if (!saved.savedOn || saved.savedOn === shift(0) || !['hoje', 'ontem'].includes(saved.when)) return saved;
  const d = parseISODate(saved.savedOn);
  return { ...saved, ...choiceFromDate(toISODate(new Date(d.getFullYear(), d.getMonth(), d.getDate() - (saved.when === 'ontem' ? 1 : 0)))) };
}

/** Data em um botão só ("Hoje, ter., 22/12"). Tocar abre Hoje | Ontem | Outra. */
export function DatePill({ error, ...choice }) {
  const [open, setOpen] = useState(choice.when === 'outra');
  const iso = dateFromChoice(choice.when, choice.other);
  const day = iso ? parseISODate(iso).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' }) : 'escolha a data';
  const name = { hoje: 'Hoje, ', ontem: 'Ontem, ', outra: '' }[choice.when];
  return (
    <div className={`date-pick ${error ? 'has-error' : ''}`}>
      <button type="button" className="date-pill" aria-expanded={open} aria-label={`Data: ${name}${day}. Trocar`} onClick={() => setOpen((v) => !v)}>
        <Icon name="calendar" size={20} />
        {name}
        {day}
        <Icon name="down" size={16} className="caret" />
      </button>
      {(open || error) && <DateChoice {...choice} aria-label="Data" />}
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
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

/**
 * Rodapé do painel: o teclado do app (com o Salvar junto) enquanto um campo de número está ativo no celular;
 * nos outros casos, os botões comuns. onKey, onSave e onDelete podem mudar a cada desenho.
 */
export function useFormFooter({ setFooter, pad = false, label, busy, onKey, onSave, onDelete }) {
  const latest = useRef({});
  latest.current = { onKey, onSave, onDelete };
  const showPad = TOUCH && pad;
  const canDelete = Boolean(onDelete);
  useEffect(() => {
    const save = () => latest.current.onSave();
    setFooter(
      showPad ? (
        <NumPad label={label} busy={busy} onSave={save} onKey={(k) => latest.current.onKey(k)} />
      ) : (
        <SheetActions label={label} busy={busy} onSave={save} onDelete={canDelete ? () => latest.current.onDelete() : null} />
      )
    );
  }, [setFooter, showPad, label, busy, canDelete]);
}

/** Depois de validar: leva o foco ao primeiro campo com erro (na ordem da tela). */
export const focusFirstError = (formRef) =>
  setTimeout(() => {
    const el = formRef.current?.querySelector('[aria-invalid="true"], .has-error button, .has-error input');
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({ block: 'center' });
  }, 0);
