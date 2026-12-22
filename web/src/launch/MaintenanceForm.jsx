import { useEffect, useRef, useState } from 'react';
import { api } from '../api/client.js';
import { useWords } from '../hooks/useAuth.jsx';
import { parseNumberBR } from '../lib/money.js';
import { Field, MoneyInput, NumberInput } from '../ui/Field.jsx';
import { SheetActions } from './common.jsx';

/** Item da reserva de manutenção: vira um custo por km. */
export default function MaintenanceForm({ onSaved, setFooter }) {
  const w = useWords();
  const [form, setForm] = useState({ description: '', cost: '', interval_km: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (f) => (v) => {
    setForm((x) => ({ ...x, [f]: v }));
    setErrors({});
  };
  const submit = async (ev) => {
    ev?.preventDefault();
    if (busy) return;
    const cost = parseNumberBR(form.cost);
    const km = Math.round(parseNumberBR(form.interval_km));
    const e = {};
    if (!form.description.trim()) e.description = 'Informe o item. Ex.: pneu';
    if (!(cost > 0)) e.cost = 'Informe o custo.';
    if (!(km > 0)) e.interval_km = 'Informe os km.';
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      await api.maintenanceItems.create({ description: form.description.trim(), cost, interval_km: km });
      onSaved('Item adicionado!');
    } catch (err) {
      setErrors({ description: err.message });
      setBusy(false);
    }
  };
  const ref = useRef();
  ref.current = submit;
  useEffect(() => {
    setFooter(<SheetActions label="Salvar item" busy={busy} onSave={() => ref.current()} />);
  }, [busy, setFooter]);
  return (
    <form className="launch-form" onSubmit={submit} noValidate>
      <Field label="Item" error={errors.description} hint={`Por exemplo, ${w.maintExample}.`}>
        {(a) => <input {...a} type="text" maxLength={120} autoFocus placeholder={`Ex.: ${w.maintItems}`} value={form.description} onChange={(e) => set('description')(e.target.value)} />}
      </Field>
      <div className="field-row">
        <Field label="Custo" error={errors.cost}>
          {(a) => <MoneyInput {...a} value={form.cost} onChange={set('cost')} />}
        </Field>
        <Field label="Dura quantos km" error={errors.interval_km}>
          {(a) => <NumberInput {...a} suffix="km" placeholder={Number(w.maintKm).toLocaleString('pt-BR')} value={form.interval_km} onChange={set('interval_km')} />}
        </Field>
      </div>
      <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
    </form>
  );
}
