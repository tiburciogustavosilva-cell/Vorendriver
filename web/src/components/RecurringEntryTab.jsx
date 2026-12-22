import { useRef, useState } from 'react';
import { catIcon } from '../lib/categories.js';
import { fmt } from '../lib/format.js';
import { useToast } from '../hooks/useToast.jsx';
import CategorySelect from './CategorySelect.jsx';

// Lançamentos mensais: "Gastos fixos" e "Ganhos fixos".
// cfg: { api, dayField, dayLabel, dayText, dayInvalidMsg, categories, defaultCategory, placeholder,
//        addLabel, savedMsg, updatedMsg, deletedMsg, confirmText(item), emptyText, hint, positive }
export default function RecurringEntryTab({ cfg, items, onSaved, onToggled }) {
  const toast = useToast();
  const blank = () => ({ id: '', description: '', amount: '', category: cfg.defaultCategory, day: '' });
  const [form, setForm] = useState(blank);
  const [busy, setBusy] = useState(false);
  const formRef = useRef();
  const descRef = useRef();

  const set = (field) => (value) => setForm((f) => ({ ...f, [field]: value }));
  const reset = () => setForm(blank());

  const submit = async (e) => {
    e.preventDefault();
    const payload = {
      description: form.description.trim(),
      amount: Number(form.amount),
      category: form.category,
      [cfg.dayField]: form.day ? Number(form.day) : null,
    };
    const day = payload[cfg.dayField];
    if (!payload.description) return toast('Informe uma descrição.', 'error');
    if (!(payload.amount >= 0)) return toast('Informe um valor válido.', 'error');
    if (day !== null && (day < 1 || day > 31)) return toast(cfg.dayInvalidMsg, 'error');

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
    onSaved();
  };

  const edit = (item) => {
    setForm({
      id: item.id,
      description: item.description,
      amount: String(item.amount),
      category: item.category,
      day: item[cfg.dayField] ?? '',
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
    onSaved();
  };

  const toggle = async (item, active) => {
    try {
      await cfg.api.update(item.id, { active });
      onToggled(item.id, active);
    } catch (err) {
      toast('Erro ao atualizar: ' + err.message, 'error');
    }
  };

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
              min="0"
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
            {cfg.dayLabel}
            <input
              type="number"
              min="1"
              max="31"
              placeholder="Opcional"
              value={form.day}
              onChange={(e) => set('day')(e.target.value)}
            />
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
      <p className="muted small">{cfg.hint}</p>

      <div className="list">
        {!items.length ? (
          <div className="empty">{cfg.emptyText}</div>
        ) : (
          items.map((f) => (
            <div className={`item ${f.active ? '' : 'inactive'}`} key={f.id}>
              <span className="item-icon">{catIcon(f.category)}</span>
              <div className="item-main">
                <span className="item-title">{f.description}</span>
                <span className="item-sub">
                  {f.category}
                  {f[cfg.dayField] ? ` · ${cfg.dayText} ${f[cfg.dayField]}` : ''}
                  {f.active ? '' : ' · inativo'}
                </span>
              </div>
              <span className={`item-amount ${cfg.positive ? 'positive' : ''}`}>{fmt(f.amount)}</span>
              <div className="item-actions">
                <label className="switch" title={f.active ? 'Ativo (clique para desativar)' : 'Inativo (clique para ativar)'}>
                  <input type="checkbox" checked={f.active} onChange={(e) => toggle(f, e.target.checked)} />
                  <span></span>
                </label>
                <button className="icon-btn" title="Editar" onClick={() => edit(f)}>
                  ✏️
                </button>
                <button className="icon-btn" title="Excluir" onClick={() => remove(f)}>
                  🗑️
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </>
  );
}
