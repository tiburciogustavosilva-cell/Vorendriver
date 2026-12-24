import { useEffect, useState } from 'react';
import { api } from '../api/client.js';
import { fmt } from '../lib/format.js';
import { parseNumberBR, toInputBR } from '../lib/money.js';
import { itemRatePerKm, maintenanceRatePerKm } from '../lib/driver.js';
import { useWords } from '../hooks/useAuth.jsx';
import { useToast } from '../hooks/useToast.jsx';
import Icon, { IconTile } from '../nav/Icon.jsx';
import { useNav } from '../nav/router.jsx';
import DayPicks from '../ui/DayPicks.jsx';
import { Field, MoneyInput, NumberInput } from '../ui/Field.jsx';
import { useConfirm } from '../ui/useConfirm.jsx';

const perKm = (v) => `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 3, maximumFractionDigits: 3 })}/km`;

// Salva só os campos mudados, mantendo os demais (ex.: preços e consumo do combustível)
function useSaveSettings(settings, onSaved) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const save = async (changes) => {
    setBusy(true);
    try {
      onSaved(await api.settings.save({ ...settings, ...changes }));
      toast('Configurações salvas!', 'ok');
    } catch (err) {
      toast('Erro ao salvar: ' + err.message, 'error');
    } finally {
      setBusy(false);
    }
  };
  return [save, busy];
}

/** Dias de trabalho e folgas. */
export function WorkDays({ settings, onSaved }) {
  const [daysOff, setDaysOff] = useState(settings.days_off || []);
  const [save, busy] = useSaveSettings(settings, onSaved);
  useEffect(() => setDaysOff(settings.days_off || []), [settings.days_off]);
  const toggle = (d) => setDaysOff((x) => (x.includes(d) ? x.filter((v) => v !== d) : [...x, d]));
  const all = daysOff.length > 6;
  const work = 7 - daysOff.length;

  return (
    <section className="tile stack">
      <h2 className="tile-title">Em quais dias você folga?</h2>
      <DayPicks label="Dias de folga" value={daysOff} onToggle={toggle} />
      <p className={all ? 'danger-text' : 'muted small'} role={all ? 'alert' : undefined}>
        {all
          ? 'Deixe pelo menos um dia de trabalho na semana.'
          : `Você trabalha ${work} ${work === 1 ? 'dia' : 'dias'} por semana. A meta divide o valor só por esses dias, e a folga não quebra sua sequência.`}
      </p>
      <button type="button" className="btn primary block" disabled={busy || all} onClick={() => save({ days_off: daysOff })}>
        Salvar folgas
      </button>
    </section>
  );
}

function MaintenanceItems({ items, onChanged }) {
  const w = useWords();
  const toast = useToast();
  const confirm = useConfirm();
  const { openSheet } = useNav();
  const remove = async (item) => {
    if (!(await confirm({ title: `Excluir “${item.description}”?`, text: 'A reserva por km diminui e a meta é recalculada.' }))) return;
    try {
      await api.maintenanceItems.remove(item.id);
      onChanged();
    } catch (err) {
      toast('Erro ao excluir: ' + err.message, 'error');
    }
  };

  return (
    <section className="tile stack">
      <header className="tile-head">
        <div>
          <h2 className="tile-title">Reserva de manutenção</h2>
          {items.length > 0 && <p className="tile-total">{perKm(maintenanceRatePerKm(items))}</p>}
        </div>
        <button type="button" className="btn soft" onClick={() => openSheet({ type: 'manutencao' })}>
          <Icon name="plus" size={20} weight="bold" />
          Adicionar
        </button>
      </header>
      {items.length > 0 && (
        <div>
          {items.map((it) => (
            <div className="item-row" key={it.id}>
              <div className="item">
                <IconTile name="wrench" />
                <span className="item-main">
                  <strong>{it.description}</strong>
                  <small>
                    {fmt(it.cost)} a cada {Number(it.interval_km).toLocaleString('pt-BR')} km
                  </small>
                  <small>custa {perKm(itemRatePerKm(it))}</small>
                </span>
              </div>
              <button type="button" className="icon-btn" aria-label={`Excluir ${it.description}`} onClick={() => remove(it)}>
                <Icon name="trash" size={20} />
              </button>
            </div>
          ))}
        </div>
      )}
      <p className="muted small">
        Cada item vira um custo por km. Por exemplo, {w.maintExample}. Quando trocar, lance o gasto na categoria Manutenção: ele sai da
        reserva.
      </p>
    </section>
  );
}

/** Carro ou moto: valor, depreciação, referência e itens de manutenção. */
export function VehicleSettings({ settings, maintItems, onSaved, onItemsChanged }) {
  const w = useWords();
  const toast = useToast();
  const refFuel = w.electric ? 'ref_charge' : 'ref_fuel';
  const toForm = (s) => Object.fromEntries(['car_value', 'depreciation_pct', 'km_per_day', 'ref_revenue', refFuel].map((k) => [k, toInputBR(s[k] ?? '')]));
  const [form, setForm] = useState(() => toForm(settings));
  const [save, busy] = useSaveSettings(settings, onSaved);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setForm(toForm(settings)), [settings]);
  const set = (f) => (v) => setForm((x) => ({ ...x, [f]: v }));
  const value = (f) => parseNumberBR(form[f]) || 0;

  const submit = (e) => {
    e.preventDefault();
    if (Object.values(form).some((v) => Number.isNaN(parseNumberBR(v)))) return toast('Confira os valores: use só números, ex.: 48.000', 'error');
    save(Object.fromEntries(Object.keys(form).map((k) => [k, value(k)])));
  };
  const input = (Input, field, label, props = {}, hint) => (
    <Field label={label} hint={hint}>
      {(a) => <Input {...a} {...props} value={form[field]} onChange={set(field)} />}
    </Field>
  );

  return (
    <>
      <form className="tile stack" onSubmit={submit}>
        <h2 className="tile-title">{w.myVehicle}</h2>
        <div className="field-row">
          {input(MoneyInput, 'car_value', `Valor ${w.ofVehicle}`)}
          {input(NumberInput, 'depreciation_pct', 'Perde por ano', { suffix: '%' })}
        </div>
        <p className="muted small">
          São {fmt((value('car_value') * value('depreciation_pct')) / 100 / 12)} de depreciação por mês. Cadastre parcela, aluguel ou seguro
          em Contas, Fixos, na categoria Veículo: eles entram no lucro real.
        </p>
        <h3 className="field-label">Sua média por dia</h3>
        <p className="muted small">
          Usada só enquanto você ainda não tem dias lançados.
          {w.electric && ` Carrega em casa? Lance a recarga de cada dia e cadastre a conta de luz sem a parte ${w.ofVehicle}: assim ela entra no lucro e não conta duas vezes.`}
        </p>
        <div className="field-row three">
          {input(MoneyInput, 'ref_revenue', 'Faturamento')}
          {input(MoneyInput, refFuel, w.energy)}
          {input(NumberInput, 'km_per_day', 'Km', { suffix: 'km' })}
        </div>
        <button type="submit" className="btn primary block" disabled={busy}>
          Salvar
        </button>
      </form>
      <MaintenanceItems items={maintItems} onChanged={onItemsChanged} />
    </>
  );
}
