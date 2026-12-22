import { useEffect, useState } from 'react';
import { api } from '../api/client.js';
import { fmt } from '../lib/format.js';
import { itemRatePerKm, maintenanceRatePerKm, WEEKDAYS } from '../lib/driver.js';
import { useToast } from '../hooks/useToast.jsx';

const perKm = (v) => `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 3, maximumFractionDigits: 3 })}/km`;
const toForm = (s) => ({
  car_value: String(s.car_value ?? ''),
  depreciation_pct: String(s.depreciation_pct ?? ''),
  days_off: s.days_off || [],
  km_per_day: String(s.km_per_day ?? ''),
  ref_revenue: String(s.ref_revenue ?? ''),
  ref_fuel: String(s.ref_fuel ?? ''),
});

function MaintenanceItems({ items, onChanged }) {
  const toast = useToast();
  const [form, setForm] = useState({ description: '', cost: '', interval_km: '' });
  const [busy, setBusy] = useState(false);
  const set = (f) => (e) => setForm((x) => ({ ...x, [f]: e.target.value }));
  const total = maintenanceRatePerKm(items);

  const add = async (e) => {
    e.preventDefault();
    const payload = {
      description: form.description.trim(),
      cost: Number(form.cost),
      interval_km: Math.round(Number(form.interval_km)),
    };
    if (!payload.description) return toast('Informe o item (ex.: Pneus).', 'error');
    if (!(payload.cost > 0)) return toast('Informe o custo do item.', 'error');
    if (!(payload.interval_km > 0)) return toast('Informe a cada quantos km o item é trocado.', 'error');
    setBusy(true);
    try {
      await api.maintenanceItems.create(payload);
      setForm({ description: '', cost: '', interval_km: '' });
      onChanged();
    } catch (err) {
      toast('Erro ao salvar: ' + err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (item) => {
    if (!confirm(`Excluir o item "${item.description}"?`)) return;
    try {
      await api.maintenanceItems.remove(item.id);
      onChanged();
    } catch (err) {
      toast('Erro ao excluir: ' + err.message, 'error');
    }
  };

  return (
    <div className="settings-block">
      <h4>🔧 Reserva de manutenção por km</h4>
      <p className="muted small">
        Cada item vira um custo por km. Ex.: pneus de R$ 1.600 que duram 40.000 km custam R$ 0,04 por km. Quando trocar, lance o gasto
        na categoria "Manutenção": ele sai da reserva.
      </p>
      {items.length > 0 && (
        <table className="data-table">
          <thead>
            <tr>
              <th>Item</th>
              <th>Custo</th>
              <th>Dura</th>
              <th>Por km</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {items.map((it) => (
              <tr key={it.id}>
                <td>{it.description}</td>
                <td>{fmt(it.cost)}</td>
                <td>{Number(it.interval_km).toLocaleString('pt-BR')} km</td>
                <td>{perKm(itemRatePerKm(it))}</td>
                <td>
                  <button className="icon-btn" title="Excluir" onClick={() => remove(it)}>
                    🗑️
                  </button>
                </td>
              </tr>
            ))}
            <tr className="total">
              <td colSpan={3}>Total da reserva</td>
              <td>{perKm(total)}</td>
              <td></td>
            </tr>
          </tbody>
        </table>
      )}
      <form className="row" onSubmit={add}>
        <label className="grow">
          Item
          <input maxLength={120} placeholder="Ex.: Pneus, óleo, freio" value={form.description} onChange={set('description')} />
        </label>
        <label>
          Custo (R$)
          <input type="number" step="0.01" min="0.01" inputMode="decimal" placeholder="1600" value={form.cost} onChange={set('cost')} />
        </label>
        <label>
          Dura (km)
          <input type="number" step="1" min="1" inputMode="numeric" placeholder="40000" value={form.interval_km} onChange={set('interval_km')} />
        </label>
        <div className="actions">
          <button type="submit" className="btn primary" disabled={busy}>
            Adicionar
          </button>
        </div>
      </form>
    </div>
  );
}

export default function DriverSettings({ settings, maintItems, onSaved, onItemsChanged, open = false }) {
  const toast = useToast();
  const [form, setForm] = useState(() => toForm(settings));
  const [busy, setBusy] = useState(false);
  useEffect(() => setForm(toForm(settings)), [settings]);

  const set = (f) => (e) => setForm((x) => ({ ...x, [f]: e.target.value }));
  const toggleDay = (d) =>
    setForm((x) => ({ ...x, days_off: x.days_off.includes(d) ? x.days_off.filter((v) => v !== d) : [...x.days_off, d] }));

  const save = async (e) => {
    e.preventDefault();
    if (form.days_off.length > 6) return toast('Deixe pelo menos um dia de trabalho na semana.', 'error');
    const payload = {
      ...settings, // mantém os demais campos (ex.: preços e consumo do combustível)
      car_value: Number(form.car_value) || 0,
      depreciation_pct: Number(form.depreciation_pct) || 0,
      days_off: form.days_off,
      km_per_day: Number(form.km_per_day) || 0,
      ref_revenue: Number(form.ref_revenue) || 0,
      ref_fuel: Number(form.ref_fuel) || 0,
    };
    setBusy(true);
    try {
      onSaved(await api.settings.save(payload));
      toast('Configurações salvas!', 'ok');
    } catch (err) {
      toast('Erro ao salvar: ' + err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const depMonth = ((Number(form.car_value) || 0) * (Number(form.depreciation_pct) || 0)) / 100 / 12;

  return (
    <details className="uber-settings" open={open}>
      <summary>⚙️ Configurações do motorista (folgas, carro, manutenção)</summary>

      <form onSubmit={save}>
        <div className="settings-block">
          <h4>📅 Folgas</h4>
          <p className="muted small">Dias da semana em que você não roda. A meta divide o valor só pelos dias de trabalho.</p>
          <div className="weekday-picks">
            {WEEKDAYS.map((name, d) => (
              <label key={d} className={form.days_off.includes(d) ? 'on' : ''}>
                <input type="checkbox" checked={form.days_off.includes(d)} onChange={() => toggleDay(d)} />
                {name}
              </label>
            ))}
          </div>
        </div>

        <div className="settings-block">
          <h4>🚙 Carro</h4>
          <div className="row">
            <label>
              Valor do carro (R$)
              <input type="number" step="1" min="0" inputMode="decimal" value={form.car_value} onChange={set('car_value')} />
            </label>
            <label>
              Depreciação (% ao ano)
              <input type="number" step="0.5" min="0" max="100" inputMode="decimal" value={form.depreciation_pct} onChange={set('depreciation_pct')} />
            </label>
          </div>
          <p className="muted small">
            Depreciação: {fmt(depMonth)} por mês. Cadastre a parcela, o aluguel ou o seguro do carro em "Gastos fixos" com a categoria
            "Veículo": eles entram no lucro real.
          </p>
        </div>

        <div className="settings-block">
          <h4>📊 Sua referência (usada enquanto não há dados lançados)</h4>
          <div className="row">
            <label>
              Faturamento por dia (R$)
              <input type="number" step="1" min="0" inputMode="decimal" value={form.ref_revenue} onChange={set('ref_revenue')} />
            </label>
            <label>
              Gasolina por dia (R$)
              <input type="number" step="1" min="0" inputMode="decimal" value={form.ref_fuel} onChange={set('ref_fuel')} />
            </label>
            <label>
              Km por dia
              <input type="number" step="1" min="0" inputMode="decimal" value={form.km_per_day} onChange={set('km_per_day')} />
            </label>
          </div>
        </div>

        <div className="actions">
          <button type="submit" className="btn primary" disabled={busy}>
            Salvar configurações
          </button>
        </div>
      </form>

      <MaintenanceItems items={maintItems} onChanged={onItemsChanged} />
    </details>
  );
}
