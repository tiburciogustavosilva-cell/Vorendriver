import { useEffect, useRef, useState } from 'react';
import { api } from '../api/client.js';
import { useData } from '../data/DataProvider.jsx';
import { fmt, sum, toISODate } from '../lib/format.js';
import { parseNumberBR, toInputBR } from '../lib/money.js';
import { RESERVE_KINDS, reserveKind } from '../lib/reserves.js';
import Icon from '../nav/Icon.jsx';
import { Field, MoneyInput, Segmented } from '../ui/Field.jsx';
import { useConfirm } from '../ui/useConfirm.jsx';
import { SheetActions } from './common.jsx';

/** Nova reserva ou edição: juntar um valor até uma data, ou guardar um valor por mês. */
export default function ReserveForm({ editItem, onSaved, setFooter }) {
  const confirm = useConfirm();
  const { data, goal } = useData();
  const [form, setForm] = useState(() => ({
    kind: editItem?.kind || 'emergencia',
    name: editItem?.name || reserveKind('emergencia').name,
    mode: !editItem || editItem.monthly_amount != null ? 'mensal' : 'data',
    target_amount: editItem?.target_amount != null ? toInputBR(editItem.target_amount) : '',
    target_date: editItem?.target_date || '',
    monthly_amount: editItem?.monthly_amount != null ? toInputBR(editItem.monthly_amount) : '',
  }));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (field) => (value) => {
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined }));
    setFormError('');
  };
  const changeKind = (next) =>
    setForm((f) => ({ ...f, kind: next, name: !f.name || f.name === reserveKind(f.kind).name ? reserveKind(next).name : f.name }));

  // Sugestão da reserva de emergência: 6 meses de gastos (fixos + dia a dia)
  const monthlySpend = sum(data.fixed.filter((f) => f.active)) + (goal ? goal.variable.perDay * 30 : 0);

  const run = async (fn, msg) => {
    setBusy(true);
    try {
      await fn();
      onSaved(msg);
    } catch (err) {
      setFormError(err.message);
      setBusy(false);
    }
  };
  const submit = (ev) => {
    ev?.preventDefault();
    if (busy) return;
    const e = {};
    const byMonth = form.mode === 'mensal';
    const target = parseNumberBR(form.target_amount);
    const monthly = parseNumberBR(form.monthly_amount);
    if (!form.name.trim()) e.name = 'Dê um nome para a reserva.';
    if (byMonth && !(monthly > 0)) e.monthly_amount = 'Informe quanto guardar por mês. Ex.: 200,00';
    if (!byMonth && !(target > 0)) e.target_amount = 'Informe quanto quer juntar. Ex.: 1.900,00';
    if (byMonth && target != null && !(target > 0)) e.target_amount = 'Não entendi o valor. Ex.: 6.000,00';
    if (!byMonth && !form.target_date) e.target_date = 'Escolha a data.';
    setErrors(e);
    if (Object.keys(e).length) return;
    const payload = {
      kind: form.kind,
      name: form.name.trim(),
      target_amount: target,
      target_date: form.target_date || null,
      monthly_amount: byMonth ? monthly : null,
    };
    run(() => (editItem ? api.reserves.update(editItem.id, payload) : api.reserves.create(payload)), editItem ? 'Reserva atualizada!' : 'Reserva criada!');
  };
  const remove = async () => {
    const ok = await confirm({ title: `Excluir “${editItem.name}”?`, text: 'O histórico do que foi guardado também será apagado.' });
    if (ok) run(() => api.reserves.remove(editItem.id), 'Reserva excluída.');
  };

  const actions = useRef();
  actions.current = { submit, remove };
  useEffect(() => {
    setFooter(
      <SheetActions
        label={editItem ? 'Salvar alterações' : 'Criar reserva'}
        busy={busy}
        onSave={() => actions.current.submit()}
        onDelete={editItem ? () => actions.current.remove() : null}
      />
    );
  }, [busy, editItem, setFooter]);

  const targetField = (label, hint) => (
    <Field label={label} error={errors.target_amount} hint={hint}>
      {(a) => <MoneyInput {...a} value={form.target_amount} onChange={set('target_amount')} />}
    </Field>
  );
  return (
    <form className="launch-form" onSubmit={submit} noValidate>
      <fieldset className="field">
        <legend>Para quê?</legend>
        <div className="chip-grid">
          {RESERVE_KINDS.map((k) => (
            <button key={k.id} type="button" className={`chip ${form.kind === k.id ? 'on' : ''}`} aria-pressed={form.kind === k.id} onClick={() => changeKind(k.id)}>
              <Icon name={k.icon} size={22} weight="duotone" />
              <span>{k.id === 'emergencia' ? 'Emergência' : k.id === 'seguro' ? 'Seguro' : k.name}</span>
            </button>
          ))}
        </div>
        <p className="field-hint">
          {reserveKind(form.kind).hint}
          {form.kind === 'emergencia' && monthlySpend > 0 && ` Seus gastos são de uns ${fmt(monthlySpend)} por mês: 6 meses dão ${fmt(monthlySpend * 6)}.`}
        </p>
      </fieldset>
      <Field label="Nome" error={errors.name}>
        {(a) => <input {...a} type="text" maxLength={120} value={form.name} onChange={(e) => set('name')(e.target.value)} />}
      </Field>
      <Segmented
        label="Como guardar"
        value={form.mode}
        onChange={set('mode')}
        options={[
          { value: 'mensal', label: 'Um valor por mês' },
          { value: 'data', label: 'Juntar até uma data' },
        ]}
      />
      {form.mode === 'mensal' ? (
        <div className="field-row">
          <Field label="Guardar por mês" error={errors.monthly_amount}>
            {(a) => <MoneyInput {...a} value={form.monthly_amount} onChange={set('monthly_amount')} />}
          </Field>
          {targetField('Até juntar', 'Opcional')}
        </div>
      ) : (
        <div className="field-row">
          {targetField('Quanto juntar')}
          <Field label="Até quando" error={errors.target_date}>
            {(a) => <input {...a} type="date" min={toISODate(new Date())} value={form.target_date} onChange={(e) => set('target_date')(e.target.value)} />}
          </Field>
        </div>
      )}
      {formError && (
        <p className="form-banner error" role="alert">
          {formError}
        </p>
      )}
      <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
    </form>
  );
}

/** Guardar dinheiro numa reserva ou usar o que já está nela. */
export function ReserveMoveForm({ reserve, sign, onSaved, setFooter }) {
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (ev) => {
    ev?.preventDefault();
    const value = parseNumberBR(amount);
    if (!(value > 0)) return setError('Informe o valor. Ex.: 50,00');
    setBusy(true);
    try {
      await api.reserves.move(reserve.id, { amount: sign * value, date: toISODate(new Date()) });
      onSaved(sign > 0 ? `${fmt(value)} guardados em ${reserve.name}.` : `${fmt(value)} usados de ${reserve.name}.`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };
  const ref = useRef();
  ref.current = submit;
  useEffect(() => {
    setFooter(<SheetActions label={sign > 0 ? 'Guardar' : 'Usar'} busy={busy} onSave={() => ref.current()} />);
  }, [busy, sign, setFooter]);
  return (
    <form className="launch-form" onSubmit={submit} noValidate>
      <Field
        label={sign > 0 ? 'Quanto vai guardar?' : 'Quanto vai usar?'}
        error={error}
        hint={`Hoje há ${fmt(reserve.saved)} em ${reserve.name}. ${sign > 0 ? 'O valor sai do saldo disponível para as contas.' : 'O valor volta para o saldo disponível.'}`}
      >
        {(a) => (
          <MoneyInput
            {...a}
            big
            autoFocus
            value={amount}
            onChange={(v) => {
              setAmount(v);
              setError('');
            }}
          />
        )}
      </Field>
      <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
    </form>
  );
}
