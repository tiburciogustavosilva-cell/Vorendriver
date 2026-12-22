import { useEffect, useRef, useState } from 'react';
import { catIcon } from '../lib/categories.js';
import { defaultDate, fmt, formatDay, groupByDate, sum } from '../lib/format.js';
import { useToast } from '../hooks/useToast.jsx';
import CategorySelect from './CategorySelect.jsx';

// Lançamentos com data: "Gastos do dia" e "Ganhos".
// cfg: { api, dateField, categories, defaultCategory, placeholder, addLabel,
//        savedMsg, updatedMsg, deletedMsg, confirmText(item), emptyText, positive }
export default function DatedEntryTab({ cfg, items, year, month, onSaved, onDeleted }) {
  const toast = useToast();
  const blank = (category = cfg.defaultCategory) => ({
    id: '',
    description: '',
    amount: '',
    category,
    date: defaultDate(year, month),
  });
  const [form, setForm] = useState(blank);
  const [busy, setBusy] = useState(false);
  const formRef = useRef();
  const descRef = useRef();

  // Ao trocar de mês, a data padrão acompanha (se não estiver editando)
  useEffect(() => {
    setForm((f) => (f.id ? f : { ...f, date: defaultDate(year, month) }));
  }, [year, month]);

  const set = (field) => (value) => setForm((f) => ({ ...f, [field]: value }));
  const reset = () => setForm((f) => blank(f.category)); // mantém a última categoria

  const submit = async (e) => {
    e.preventDefault();
    const payload = {
      description: form.description.trim(),
      amount: Number(form.amount),
      category: form.category,
      [cfg.dateField]: form.date,
    };
    if (!payload.description) return toast('Informe uma descrição.', 'error');
    if (!(payload.amount > 0)) return toast('Informe um valor maior que zero.', 'error');

    setBusy(true);
    try {
      if (form.id) await cfg.api.update(form.id, payload);
      else await cfg.api.create(payload);
    } catch (err) {
      return toast('Erro ao salvar: ' + err.message, 'error');
    } finally {
      setBusy(false);
    }
    toast(form.id ? cfg.updatedMsg : cfg.savedMsg, 'ok');
    reset();
    onSaved(payload[cfg.dateField]);
  };

  const edit = (item) => {
    setForm({
      id: item.id,
      description: item.description,
      amount: String(item.amount),
      category: item.category,
      date: item[cfg.dateField],
    });
    formRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    descRef.current.focus();
  };

  const remove = async (item) => {
    if (!confirm(cfg.confirmText(item))) return;
    try {
      await cfg.api.remove(item.id);
    } catch (err) {
      return toast('Erro ao excluir: ' + err.message, 'error');
    }
    toast(cfg.deletedMsg, 'ok');
    if (form.id === item.id) reset();
    onDeleted();
  };

  const groups = groupByDate(items, cfg.dateField);

  return (
    <>
      <form className="form" ref={formRef} onSubmit={submit}>
        <div className="row">
          <label className="grow">
            Descrição
            <input
              ref={descRef}
              required
              maxLength={120}
              placeholder={cfg.placeholder}
              value={form.description}
              onChange={(e) => set('description')(e.target.value)}
            />
          </label>
          <label>
            Valor (R$)
            <input
              type="number"
              step="0.01"
              min="0.01"
              inputMode="decimal"
              required
              placeholder="0,00"
              value={form.amount}
              onChange={(e) => set('amount')(e.target.value)}
            />
          </label>
        </div>
        <div className="row">
          <label className="grow">
            Categoria
            <CategorySelect categories={cfg.categories} value={form.category} onChange={set('category')} />
          </label>
          <label>
            Data
            <input type="date" required value={form.date} onChange={(e) => set('date')(e.target.value)} />
          </label>
        </div>
        <div className="actions">
          {form.id && (
            <button type="button" className="btn ghost" onClick={reset}>
              Cancelar
            </button>
          )}
          <button type="submit" className="btn primary" disabled={busy}>
            {form.id ? 'Salvar alterações' : cfg.addLabel}
          </button>
        </div>
      </form>

      <div className="list">
        {!items.length ? (
          <div className="empty">{cfg.emptyText}</div>
        ) : (
          groups.map(([date, list]) => (
            <div className="day-group" key={date}>
              <div className="day-header">
                <span>{formatDay(date)}</span>
                {cfg.positive ? <span className="positive">+ {fmt(sum(list))}</span> : <span>{fmt(sum(list))}</span>}
              </div>
              {list.map((e) => (
                <div className="item" key={e.id}>
                  <span className="item-icon">{catIcon(e.category)}</span>
                  <div className="item-main">
                    <span className="item-title">{e.description}</span>
                    <span className="item-sub">{e.category}</span>
                  </div>
                  <span className={`item-amount ${cfg.positive ? 'positive' : ''}`}>{fmt(e.amount)}</span>
                  <div className="item-actions">
                    <button className="icon-btn" title="Editar" onClick={() => edit(e)}>
                      ✏️
                    </button>
                    <button className="icon-btn" title="Excluir" onClick={() => remove(e)}>
                      🗑️
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ))
        )}
      </div>
    </>
  );
}
