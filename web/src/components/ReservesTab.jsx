import { useRef, useState } from 'react';
import { api } from '../api/client.js';
import { fmt, parseISODate, sum, toISODate } from '../lib/format.js';
import { addDays, countWorkDays, startOfDay } from '../lib/driver.js';
import { HORIZON_DAYS } from '../lib/uberGoal.js';
import { RESERVE_KINDS, reserveKind, reservesPerDay } from '../lib/reserves.js';
import { useToast } from '../hooks/useToast.jsx';

const blankForm = (kind = 'emergencia') => ({
  id: '',
  kind,
  name: reserveKind(kind).name,
  target_amount: '',
  target_date: '',
  monthly_amount: '',
});
const optional = (v) => (v === '' || v == null ? null : Number(v));
const dateBR = (iso) => parseISODate(iso).toLocaleDateString('pt-BR');

function PlanText({ reserve, plan }) {
  if (plan.done) return <span className="positive">Meta atingida ✓</span>;
  if (plan.mode === 'monthly')
    return (
      <>
        Guardar {fmt(plan.perMonth)}/mês = <strong>{fmt(plan.perDay)} por dia de trabalho</strong>
        {plan.monthsLeft != null && ` · faltam ${fmt(plan.remaining)} (~${plan.monthsLeft} ${plan.monthsLeft === 1 ? 'mês' : 'meses'})`}
      </>
    );
  return (
    <>
      Faltam {fmt(plan.remaining)} até {dateBR(reserve.target_date)}
      {plan.late ? ' (data já passou)' : ` (${plan.workDays} dias de trabalho)`} = <strong>{fmt(plan.perDay)} por dia</strong>
    </>
  );
}

function ReserveCard({ reserve, plan, onEdit, onChanged }) {
  const toast = useToast();
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const kind = reserveKind(reserve.kind);

  const move = async (sign) => {
    const value = Number(amount);
    if (!(value > 0)) return toast('Informe o valor.', 'error');
    setBusy(true);
    try {
      await api.reserves.move(reserve.id, { amount: sign * value, date: toISODate(new Date()) });
      toast(sign > 0 ? `${fmt(value)} guardados em ${reserve.name}.` : `${fmt(value)} usados de ${reserve.name}.`, 'ok');
      setAmount('');
      onChanged();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!confirm(`Excluir a reserva "${reserve.name}"?\nO histórico do que foi guardado também será apagado.`)) return;
    try {
      await api.reserves.remove(reserve.id);
      onChanged();
    } catch (err) {
      toast('Erro ao excluir: ' + err.message, 'error');
    }
  };

  return (
    <div className="reserve-card">
      <div className="reserve-head">
        <span className="item-icon">{kind.icon}</span>
        <div className="item-main">
          <span className="item-title">
            {reserve.name}
            {reserve.kind === 'objetivo' && <span className="tag">meta dos sonhos</span>}
          </span>
          <span className="item-sub">
            Guardado <strong>{fmt(plan.saved)}</strong>
            {plan.target != null && ` de ${fmt(plan.target)}`}
          </span>
        </div>
        <div className="item-actions">
          <button className="icon-btn" title="Editar" onClick={() => onEdit(reserve)}>
            ✏️
          </button>
          <button className="icon-btn" title="Excluir" onClick={remove}>
            🗑️
          </button>
        </div>
      </div>
      {plan.progress != null && (
        <div className="cat-bar">
          <div style={{ width: `${(plan.progress * 100).toFixed(1)}%` }} />
        </div>
      )}
      <p className="small">
        <PlanText reserve={reserve} plan={plan} />
      </p>
      <div className="reserve-move">
        <input
          type="number"
          step="0.01"
          min="0.01"
          inputMode="decimal"
          placeholder="Valor (R$)"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
        <button className="btn primary" disabled={busy} onClick={() => move(1)}>
          Guardar
        </button>
        <button className="btn ghost" disabled={busy || plan.saved <= 0} onClick={() => move(-1)}>
          Usar
        </button>
      </div>
    </div>
  );
}

export default function ReservesTab({ driver, goal, data }) {
  const toast = useToast();
  const [form, setForm] = useState(() => blankForm());
  const [busy, setBusy] = useState(false);
  const formRef = useRef();
  const set = (f) => (e) => setForm((x) => ({ ...x, [f]: e.target.value }));

  const today = startOfDay(new Date());
  const daysOff = driver.settings.days_off || [];
  const workDays30 = goal ? goal.workDaysHorizon : countWorkDays(today, addDays(today, HORIZON_DAYS - 1), daysOff);
  const { ideal, dream, plans } = reservesPerDay(driver.reserves, today, daysOff, workDays30);
  const totalSaved = sum(driver.reserves.map((r) => ({ amount: r.saved })));
  const perMonth = plans.reduce((a, p) => a + (p.plan.perMonth || 0), 0);

  // Sugestão da reserva de emergência: 6 meses de gastos (fixos + dia a dia)
  const monthlySpend = sum(data.fixed.filter((f) => f.active)) + (goal ? goal.variable.perDay * 30 : 0);
  const kind = reserveKind(form.kind);

  const changeKind = (e) => {
    const next = e.target.value;
    setForm((x) => ({ ...x, kind: next, name: x.name === reserveKind(x.kind).name || !x.name ? reserveKind(next).name : x.name }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const payload = {
      kind: form.kind,
      name: form.name.trim(),
      target_amount: optional(form.target_amount),
      target_date: form.target_date || null,
      monthly_amount: optional(form.monthly_amount),
    };
    if (!payload.name) return toast('Dê um nome para a reserva.', 'error');
    if (payload.monthly_amount == null && (payload.target_amount == null || !payload.target_date))
      return toast('Informe quanto guardar por mês, ou o valor e a data da meta.', 'error');
    setBusy(true);
    try {
      if (form.id) await api.reserves.update(form.id, payload);
      else await api.reserves.create(payload);
      toast(form.id ? 'Reserva atualizada!' : 'Reserva criada!', 'ok');
      setForm(blankForm(form.kind));
      driver.reloadReserves();
    } catch (err) {
      toast('Erro ao salvar: ' + err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const edit = (r) => {
    setForm({
      id: r.id,
      kind: r.kind,
      name: r.name,
      target_amount: r.target_amount ?? '',
      target_date: r.target_date ?? '',
      monthly_amount: r.monthly_amount ?? '',
    });
    formRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  return (
    <>
      <div className="stat-grid">
        <div className="stat">
          <span className="label">Total guardado</span>
          <strong className="positive">{fmt(totalSaved)}</strong>
          <span className="hint">
            em {driver.reserves.length} {driver.reserves.length === 1 ? 'reserva' : 'reservas'}
          </span>
        </div>
        <div className="stat">
          <span className="label">Na meta ideal</span>
          <strong>{fmt(ideal)}/dia</strong>
          <span className="hint">emergência, férias, IPVA, seguro, impostos</span>
        </div>
        <div className="stat">
          <span className="label">Na meta dos sonhos</span>
          <strong>{fmt(dream)}/dia</strong>
          <span className="hint">objetivos · {fmt(perMonth)}/mês no total</span>
        </div>
      </div>

      <form className="form" ref={formRef} onSubmit={submit}>
        <h3 className="form-title">{form.id ? 'Editar reserva' : 'Nova reserva'}</h3>
        <div className="row">
          <label>
            Tipo
            <select value={form.kind} onChange={changeKind}>
              {RESERVE_KINDS.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.icon} {k.name}
                </option>
              ))}
            </select>
          </label>
          <label className="grow">
            Nome
            <input maxLength={120} value={form.name} onChange={set('name')} />
          </label>
        </div>
        <div className="row">
          <label>
            Juntar (R$)
            <input type="number" step="0.01" min="0.01" inputMode="decimal" placeholder="Opcional" value={form.target_amount} onChange={set('target_amount')} />
          </label>
          <label>
            Até
            <input type="date" min={toISODate(today)} value={form.target_date} onChange={set('target_date')} />
          </label>
          <label>
            Ou guardar por mês (R$)
            <input type="number" step="0.01" min="0.01" inputMode="decimal" placeholder="Opcional" value={form.monthly_amount} onChange={set('monthly_amount')} />
          </label>
        </div>
        <p className="muted small">
          {kind.hint}
          {form.kind === 'emergencia' && monthlySpend > 0 && ` Seus gastos são de uns ${fmt(monthlySpend)}/mês: 6 meses = ${fmt(monthlySpend * 6)}.`}
        </p>
        <div className="actions">
          {form.id && (
            <button type="button" className="btn ghost" onClick={() => setForm(blankForm())}>
              Cancelar
            </button>
          )}
          <button type="submit" className="btn primary" disabled={busy}>
            {form.id ? 'Salvar alterações' : 'Criar reserva'}
          </button>
        </div>
      </form>

      <div className="list">
        {!plans.length ? (
          <div className="empty">
            Nenhuma reserva ainda.
            <br />
            Comece pela reserva de emergência.
          </div>
        ) : (
          plans.map(({ reserve, plan }) => (
            <ReserveCard key={reserve.id} reserve={reserve} plan={plan} onEdit={edit} onChanged={driver.reloadReserves} />
          ))
        )}
      </div>
      <p className="muted small">
        O valor por dia de cada reserva entra na meta ideal (objetivos, na dos sonhos). O que você guarda sai do saldo disponível para as
        contas; o que você usa volta para ele.
        {!goal && ' A meta só é calculada no mês atual.'}
      </p>
    </>
  );
}
