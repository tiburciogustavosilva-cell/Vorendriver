import { useEffect, useRef, useState } from 'react';
import { toInputBR, parseNumberBR } from '../lib/money.js';
import { Field, MoneyInput, NumberInput } from '../ui/Field.jsx';
import { useConfirm } from '../ui/useConfirm.jsx';
import { CategoryChips, isNetworkError, SheetActions } from './common.jsx';

/** Gasto ou ganho fixo (todo mês). cfg: FIXED_CFG ou FIXED_INCOME_CFG, em lib/entryConfigs.js */
export default function FixedForm({ cfg, editItem, onSaved, setFooter }) {
  const confirm = useConfirm();
  const [form, setForm] = useState(() => ({
    description: editItem?.description || '',
    amount: editItem ? toInputBR(editItem.amount) : '',
    category: editItem?.category || cfg.defaultCategory,
    day: editItem?.[cfg.dayField] ? String(editItem[cfg.dayField]) : '',
  }));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (field) => (value) => {
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined }));
    setFormError('');
  };

  const run = async (fn, msg) => {
    setBusy(true);
    try {
      await fn();
      onSaved(msg);
    } catch (err) {
      setFormError(isNetworkError(err) ? 'Sem internet: nada foi alterado. Tente de novo quando a conexão voltar.' : err.message);
      setBusy(false);
    }
  };

  const submit = (ev) => {
    ev?.preventDefault();
    if (busy) return;
    const e = {};
    const amount = parseNumberBR(form.amount);
    const day = form.day ? Number(form.day) : null;
    if (amount == null) e.amount = 'Informe o valor. Ex.: 99,90';
    else if (Number.isNaN(amount) || amount < 0) e.amount = 'Não entendi o valor. Ex.: 99,90';
    if (!form.description.trim()) e.description = 'Dê um nome. Ex.: aluguel';
    if (day !== null && !(Number.isInteger(day) && day >= 1 && day <= 31)) e.day = cfg.dayInvalidMsg;
    setErrors(e);
    if (Object.keys(e).length) return;
    const payload = { description: form.description.trim(), amount, category: form.category, [cfg.dayField]: day };
    run(() => (editItem ? cfg.api.update(editItem.id, payload) : cfg.api.create(payload)), editItem ? cfg.updatedMsg : cfg.savedMsg);
  };
  const remove = async () => {
    const ok = await confirm({
      title: `Excluir “${editItem.description}”?`,
      text: 'Se for só uma pausa, você pode desligar na lista e manter o registro.',
    });
    if (ok) run(() => cfg.api.remove(editItem.id), cfg.deletedMsg);
  };

  const actions = useRef();
  actions.current = { submit, remove };
  useEffect(() => {
    setFooter(
      <SheetActions
        label={editItem ? 'Salvar alterações' : 'Salvar'}
        busy={busy}
        onSave={() => actions.current.submit()}
        onDelete={editItem ? () => actions.current.remove() : null}
      />
    );
  }, [busy, editItem, setFooter]);

  return (
    <form className="launch-form" onSubmit={submit} noValidate>
      <Field label="Valor por mês" error={errors.amount}>
        {(a) => <MoneyInput {...a} big value={form.amount} onChange={set('amount')} autoFocus={!editItem} />}
      </Field>
      <Field label="Nome" error={errors.description}>
        {(a) => <input {...a} type="text" maxLength={120} placeholder={cfg.placeholder} value={form.description} onChange={(e) => set('description')(e.target.value)} />}
      </Field>
      <Field label={cfg.dayLabel} error={errors.day} hint={cfg.dayHint}>
        {(a) => <NumberInput {...a} value={form.day} onChange={set('day')} placeholder="De 1 a 31" />}
      </Field>
      <fieldset className="field">
        <legend>Categoria</legend>
        <CategoryChips options={cfg.categories} value={form.category} onChange={set('category')} />
      </fieldset>
      {formError && (
        <p className="form-banner error" role="alert">
          {formError}
        </p>
      )}
      <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
    </form>
  );
}
