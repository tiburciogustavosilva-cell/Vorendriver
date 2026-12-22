import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api/client.js';
import { CATEGORIES, INCOME_CATEGORIES } from '../lib/categories.js';
import { toISODate } from '../lib/format.js';
import { parseNumberBR, toInputBR } from '../lib/money.js';
import { useWords } from '../hooks/useAuth.jsx';
import { useData } from '../data/DataProvider.jsx';
import { Field, MoneyInput } from '../ui/Field.jsx';
import { useDraft } from '../ui/useDraft.js';
import { useConfirm } from '../ui/useConfirm.jsx';
import { fmt } from '../lib/format.js';
import { CategoryChips, DateChoice, dateFromChoice, choiceFromDate, isNetworkError, OFFLINE_MSG, SheetActions } from './common.jsx';

const KINDS = {
  gasto: {
    all: CATEGORIES,
    fallback: ['Combustível', 'Alimentação', 'Manutenção', 'Mercado', 'Contas', 'Outros'],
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
function topCategories(kind, lists) {
  const count = new Map();
  lists.flat().forEach((e) => count.set(e.category, (count.get(e.category) || 0) + 1));
  const used = [...count.entries()].sort((a, b) => b[1] - a[1]).map(([name]) => name);
  const names = [...new Set([...used, ...KINDS[kind].fallback])].filter((n) => KINDS[kind].all.some((c) => c.name === n));
  return names.slice(0, 6).map((n) => KINDS[kind].all.find((c) => c.name === n));
}

/** Gasto ou ganho avulso: valor primeiro, depois a categoria em botões e a data. Descrição é opcional. */
export default function EntryForm({ kind, editItem, onDone, onRemoved, setFooter }) {
  const confirm = useConfirm();
  const cfg = KINDS[kind];
  const w = useWords();
  const { data, driver } = useData();
  const top = useMemo(
    () =>
      topCategories(
        kind,
        kind === 'gasto'
          ? [data.daily, driver.recent.daily].map((l) => l.filter((e) => e.description !== 'Combustível Uber'))
          : [data.income, driver.recent.incomes].map((l) => l.filter((e) => e.category !== 'Uber'))
      ),
    [kind, data.daily, data.income, driver.recent.daily, driver.recent.incomes]
  );
  const initial = () =>
    editItem
      ? {
          ...choiceFromDate(editItem[cfg.dateField]),
          amount: toInputBR(editItem.amount),
          category: editItem.category,
          description: editItem.description === editItem.category ? '' : w.label(editItem.description),
        }
      : { when: 'hoje', other: '', amount: '', category: top[0]?.name || cfg.all[0].name, description: '' };
  const [form, setForm, draft] = useDraft(editItem ? `rascunho-${kind}-${editItem.id}` : `rascunho-${kind}`, initial);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const set = (field) => (value) => {
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined }));
    setFormError('');
  };
  const date = dateFromChoice(form.when, form.other);
  // a categoria escolhida aparece sempre, mesmo fora das mais usadas
  const picked = cfg.all.find((c) => c.name === form.category);
  const shown = showAll ? cfg.all : !picked || top.includes(picked) ? top : [...top.slice(0, 5), picked];

  const submit = async (ev) => {
    ev?.preventDefault();
    if (busy) return;
    const e = {};
    const amount = parseNumberBR(form.amount);
    if (amount == null) e.amount = 'Informe o valor. Ex.: 35,90';
    else if (Number.isNaN(amount)) e.amount = 'Não entendi o valor. Use só números, ex.: 35,90';
    else if (amount <= 0) e.amount = 'O valor precisa ser maior que zero.';
    if (!date) e.when = 'Escolha a data.';
    else if (date > toISODate(new Date())) e.when = 'Essa data ainda não chegou. Escolha hoje ou um dia que já passou.';
    if (form.description.length > 120) e.description = 'Use até 120 letras.';
    setErrors(e);
    if (Object.keys(e).length) return;
    if (!navigator.onLine) return setFormError(OFFLINE_MSG);

    const payload = {
      description: form.description.trim() || form.category,
      category: form.category,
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
      }
      draft.clear();
      onDone({ title: editItem ? cfg.updated : cfg.saved, date, undo });
    } catch (err) {
      setFormError(isNetworkError(err) ? OFFLINE_MSG : err.message);
    } finally {
      setBusy(false);
    }
  };

  const submitRef = useRef(submit);
  submitRef.current = submit;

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
  const removeRef = useRef(remove);
  removeRef.current = remove;
  useEffect(() => {
    setFooter(
      <SheetActions
        label={editItem ? 'Salvar alterações' : kind === 'gasto' ? 'Salvar gasto' : 'Salvar ganho'}
        busy={busy}
        onSave={() => submitRef.current()}
        onDelete={editItem ? () => removeRef.current() : null}
      />
    );
  }, [busy, editItem, kind, setFooter]);

  return (
    <form className="launch-form" onSubmit={submit} noValidate>
      {draft.restored && form.amount && (
        <p className="form-banner warn" role="status">
          Este lançamento ainda não foi salvo.{' '}
          <button type="button" className="link-btn" onClick={() => draft.clear()}>
            Descartar rascunho
          </button>
        </p>
      )}
      <Field label={kind === 'gasto' ? 'Quanto gastou?' : 'Quanto recebeu?'} error={errors.amount}>
        {(a) => <MoneyInput {...a} big value={form.amount} onChange={set('amount')} autoFocus={!editItem} />}
      </Field>

      <fieldset className="field">
        <legend>Categoria</legend>
        <CategoryChips options={shown} value={form.category} onChange={set('category')} />
        <button type="button" className="link-btn" aria-expanded={showAll} onClick={() => setShowAll((v) => !v)}>
          {showAll ? 'Ver só as mais usadas' : 'Ver todas as categorias'}
        </button>
        {kind === 'ganho' && form.category === 'Uber' && (
          <p className="field-hint">Para {w.trips}, prefira “Meu dia”: ele guarda também o combustível e o km.</p>
        )}
      </fieldset>

      <Field label="Data" error={errors.when}>
        {(a) => <DateChoice {...a} when={form.when} other={form.other} onWhen={set('when')} onOther={set('other')} />}
      </Field>

      <Field label="Descrição" optional error={errors.description} hint={`Se ficar vazio, usamos “${w.label(form.category)}”.`}>
        {(a) => (
          <input
            {...a}
            type="text"
            maxLength={120}
            enterKeyHint="done"
            placeholder={kind === 'gasto' ? 'Ex.: almoço, troca de óleo' : 'Ex.: venda, reembolso'}
            value={form.description}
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
