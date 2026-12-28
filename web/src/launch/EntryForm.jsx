import { useMemo, useRef, useState } from 'react';
import { api } from '../api/client.js';
import { CATEGORIES, INCOME_CATEGORIES } from '../lib/categories.js';
import { parseNumberBR, toInputBR } from '../lib/money.js';
import { useWords } from '../hooks/useAuth.jsx';
import { useData } from '../data/DataProvider.jsx';
import { Field, MoneyInput } from '../ui/Field.jsx';
import { useDraft } from '../ui/useDraft.js';
import { useConfirm } from '../ui/useConfirm.jsx';
import { fmt } from '../lib/format.js';
import { isDayFuel } from '../lib/driver.js';
import { repeatedExpenses } from '../lib/quick.js';
import Icon from '../nav/Icon.jsx';
import { applyKey, padInput } from '../ui/NumPad.jsx';
import {
  CategoryChips, choiceFromDate, dateFromChoice, DatePill, focusFirstError, isNetworkError, keepChoice, OFFLINE_MSG, restoreDraftDate, startChoice, useFormFooter,
} from './common.jsx';

const KINDS = {
  gasto: {
    all: CATEGORIES,
    fallback: ['Combustível', 'Recarga', 'Alimentação', 'Manutenção', 'Mercado', 'Contas', 'Outros'],
    api: api.dailyExpenses,
    dateField: 'spent_on',
    saved: 'Gasto salvo!',
    updated: 'Gasto atualizado!',
  },
  ganho: {
    all: INCOME_CATEGORIES,
    fallback: ['Outros ganhos', 'Salário', 'Freelance', 'Vendas', 'Reembolso', 'Presente'],
    api: api.incomes,
    dateField: 'received_on',
    saved: 'Ganho salvo!',
    updated: 'Ganho atualizado!',
  },
};

// As 6 categorias mais usadas nos últimos 30 dias (completa com as mais comuns)
function topCategories(kind, lists, hidden) {
  const count = new Map();
  lists.flat().forEach((e) => count.set(e.category, (count.get(e.category) || 0) + 1));
  const used = [...count.entries()].sort((a, b) => b[1] - a[1]).map(([name]) => name);
  const names = [...new Set([...used, ...KINDS[kind].fallback])].filter((n) => n !== hidden && KINDS[kind].all.some((c) => c.name === n));
  return names.slice(0, 6).map((n) => KINDS[kind].all.find((c) => c.name === n));
}

/** Gasto ou ganho avulso: valor primeiro, depois a categoria em botões e a data. Descrição é opcional. */
export default function EntryForm({ kind, editItem, onDone, onRemoved, setFooter }) {
  const confirm = useConfirm();
  const cfg = KINDS[kind];
  const w = useWords();
  const { data, driver, todayIso } = useData();
  const hidden = w.electric ? 'Combustível' : 'Recarga'; // a energia que este veículo não usa
  const top = useMemo(
    () =>
      topCategories(
        kind,
        kind === 'gasto'
          ? [data.daily, driver.recent.daily].map((l) => l.filter((e) => !isDayFuel(e)))
          : [data.income, driver.recent.incomes].map((l) => l.filter((e) => e.category !== 'Uber')),
        hidden
      ),
    [kind, hidden, data.daily, data.income, driver.recent.daily, driver.recent.incomes]
  );
  const initial = () =>
    editItem
      ? {
          ...choiceFromDate(editItem[cfg.dateField]),
          amount: toInputBR(editItem.amount),
          category: editItem.category,
          description: editItem.description === editItem.category ? '' : w.label(editItem.description),
        }
      : { ...startChoice(), amount: '', category: '', description: '' }; // sem escolha, vale a mais usada
  const [form, setForm, draft] = useDraft(editItem ? `rascunho-${kind}-${editItem.id}` : `rascunho-${kind}`, initial, restoreDraftDate);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [active, setActive] = useState(editItem ? null : 'amount'); // o teclado do app só aparece com o valor em foco
  const formRef = useRef();
  const repeated = useMemo(
    () => (kind === 'gasto' && !editItem ? repeatedExpenses([...data.daily, ...driver.recent.daily], todayIso) : []),
    [kind, editItem, data.daily, driver.recent.daily, todayIso]
  );

  const set = (field) => (value) => {
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined }));
    setFormError('');
  };
  const date = dateFromChoice(form.when, form.other);
  const category = form.category || top[0].name;
  // a categoria escolhida aparece sempre, mesmo fora das mais usadas
  const picked = cfg.all.find((c) => c.name === category);
  const shown = showAll ? cfg.all.filter((c) => c.name !== hidden || c === picked) : !picked || top.includes(picked) ? top : [...top.slice(0, 5), picked];

  const submit = async (ev) => {
    ev?.preventDefault();
    if (busy) return;
    const e = {};
    const amount = parseNumberBR(form.amount);
    if (amount == null) e.amount = 'Informe o valor. Ex.: 35,90';
    else if (Number.isNaN(amount)) e.amount = 'Não entendi o valor. Use só números, ex.: 35,90';
    else if (amount <= 0) e.amount = 'O valor precisa ser maior que zero.';
    if (!date) e.when = 'Escolha a data.';
    else if (date > todayIso) e.when = 'Essa data ainda não chegou. Escolha hoje ou um dia que já passou.';
    if (form.description.length > 120) e.description = 'Use até 120 letras.';
    setErrors(e);
    if (Object.keys(e).length) {
      if (e.amount) setActive('amount');
      return focusFirstError(formRef);
    }
    if (!navigator.onLine) return setFormError(OFFLINE_MSG);

    const payload = {
      description: form.description.trim() || category,
      category,
      amount,
      [cfg.dateField]: date,
    };
    setBusy(true);
    setFormError('');
    try {
      let undo;
      if (editItem) {
        const before = {
          description: editItem.description,
          category: editItem.category,
          amount: Number(editItem.amount),
          [cfg.dateField]: editItem[cfg.dateField],
        };
        await cfg.api.update(editItem.id, payload);
        undo = () => cfg.api.update(editItem.id, before);
      } else {
        const created = await cfg.api.create(payload);
        undo = () => cfg.api.remove(created.id);
        keepChoice(form);
      }
      draft.clear();
      onDone({ title: editItem ? cfg.updated : cfg.saved, date, undo });
    } catch (err) {
      setFormError(isNetworkError(err) ? OFFLINE_MSG : err.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    const ok = await confirm({ title: `Excluir este ${kind}?`, text: `${w.label(editItem.description)}, ${fmt(editItem.amount)}.` });
    if (!ok) return;
    setBusy(true);
    try {
      await cfg.api.remove(editItem.id);
      draft.clear();
      onRemoved(kind === 'gasto' ? 'Gasto excluído.' : 'Ganho excluído.');
    } catch (err) {
      setFormError('Não deu para excluir: ' + err.message);
      setBusy(false);
    }
  };
  useFormFooter({
    setFooter,
    pad: active === 'amount',
    label: editItem ? 'Salvar alterações' : kind === 'gasto' ? 'Salvar gasto' : 'Salvar ganho',
    busy,
    onKey: (key) => set('amount')(applyKey(form.amount, key)),
    onSave: submit,
    onDelete: editItem ? remove : null,
  });

  // Gasto que se repete: um toque salva na data escolhida, e o aviso traz o Desfazer
  const repeat = async (g) => {
    if (busy) return;
    if (!date || date > todayIso) return setErrors({ when: 'Escolha hoje ou um dia que já passou.' });
    if (!navigator.onLine) return setFormError('Sem internet: este gasto não foi salvo. Tente de novo quando a conexão voltar.');
    setBusy(true);
    setFormError('');
    try {
      const created = await cfg.api.create({ description: g.description, category: g.category, amount: g.amount, spent_on: date });
      keepChoice(form);
      draft.clear();
      onDone({ title: `${w.label(g.description)} de ${fmt(g.amount)} salvo!`, date, undo: () => cfg.api.remove(created.id) });
    } catch (err) {
      setFormError(isNetworkError(err) ? 'Sem internet: este gasto não foi salvo. Tente de novo quando a conexão voltar.' : err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="launch-form quick" onSubmit={submit} noValidate ref={formRef}>
      <DatePill when={form.when} other={form.other} onWhen={set('when')} onOther={set('other')} error={errors.when} />
      {draft.restored && form.amount && (
        <p className="form-banner warn" role="status">
          Este lançamento ainda não foi salvo.{' '}
          <button type="button" className="link-btn" onClick={() => draft.clear()}>
            Descartar rascunho
          </button>
        </p>
      )}
      {repeated.length > 0 && !form.amount && (
        <div className="repeat">
          <p className="field-label" id="repetir">
            Repetir com um toque
          </p>
          <div className="repeat-list" role="group" aria-labelledby="repetir">
            {repeated.map((g) => (
              <button key={g.key} type="button" disabled={busy} onClick={() => repeat(g)}>
                <Icon name={w.icon(g.category)} size={20} weight="duotone" />
                <span>{w.label(g.description)}</span>
                <strong>{fmt(g.amount)}</strong>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className={`quick-amount ${active === 'amount' ? 'active' : ''} ${errors.amount ? 'has-error' : ''}`}>
        <Field label={kind === 'gasto' ? 'Quanto gastou?' : 'Quanto recebeu?'} error={errors.amount}>
          {(a) => <MoneyInput {...a} {...padInput} big placeholder="0" value={form.amount} onChange={set('amount')} onFocus={() => setActive('amount')} autoFocus={!editItem} />}
        </Field>
      </div>

      <fieldset className="field">
        <legend>Categoria</legend>
        <CategoryChips options={shown} value={category} onChange={set('category')} />
        <button type="button" className="link-btn" aria-expanded={showAll} onClick={() => setShowAll((v) => !v)}>
          {showAll ? 'Ver só as mais usadas' : 'Ver todas as categorias'}
        </button>
        {kind === 'ganho' && category === 'Uber' && (
          <p className="field-hint">Para {w.trips}, prefira “Meu dia”: ele guarda também {w.theFuel} e o km.</p>
        )}
      </fieldset>

      <Field label="Descrição" optional error={errors.description} hint={`Se ficar vazio, usamos “${w.label(category)}”.`}>
        {(a) => (
          <input
            {...a}
            type="text"
            maxLength={120}
            enterKeyHint="done"
            placeholder={kind === 'gasto' ? `Ex.: almoço, ${w.maintExpense}` : 'Ex.: venda, reembolso'}
            value={form.description}
            onFocus={() => setActive('description')}
            onChange={(e) => set('description')(e.target.value)}
          />
        )}
      </Field>

      {formError && (
        <p className="form-banner error" role="alert">
          {formError}
        </p>
      )}
      <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
    </form>
  );
}
