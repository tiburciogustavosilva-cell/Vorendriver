import { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client.js';
import { fmt } from '../lib/format.js';
import { WEEKDAYS, maintenanceRatePerKm } from '../lib/driver.js';
import { HORIZON_DAYS, computeDynamicGoal } from '../lib/uberGoal.js';
import { compareFuels, realConsumption, rentVsFinance } from '../lib/simulate.js';
import { useToast } from '../hooks/useToast.jsx';

const num = (v, d = 2) => Number(v).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const perKm = (v) => `R$ ${num(v, 3)}/km`;
const signed = (v) => (Math.abs(v) < 0.005 ? '—' : `${v > 0 ? '+' : '−'} ${fmt(Math.abs(v))}`);
const toNum = (v) => Number(String(v).replace(',', '.')) || 0;

// ---------------------------------------------------------------
//  E se...? (gasolina e folgas)
// ---------------------------------------------------------------
function WhatIf({ inputs, goal }) {
  const current = inputs.settings.days_off || [];
  const [fuelPct, setFuelPct] = useState('10');
  const [daysOff, setDaysOff] = useState(current);
  useEffect(() => setDaysOff(inputs.settings.days_off || []), [inputs.settings.days_off]);

  const toggle = (d) => setDaysOff((x) => (x.includes(d) ? x.filter((v) => v !== d) : [...x, d]));
  const allOff = daysOff.length >= 7;
  const sim = useMemo(
    () =>
      allOff
        ? null
        : computeDynamicGoal({ ...inputs, settings: { ...inputs.settings, days_off: daysOff }, fuelFactor: 1 + toNum(fuelPct) / 100 }),
    [inputs, daysOff, fuelPct, allOff]
  );

  const shortfall = (g) => g.schedule.reduce((a, b) => a + b.shortfall, 0);
  const rows = sim && [
    ['Meta mínima', goal.levels.min, sim.levels.min, true],
    ['Meta ideal', goal.levels.ideal, sim.levels.ideal, true],
    ['Meta dos sonhos', goal.levels.dream, sim.levels.dream, true],
    ['Combustível por dia rodado', goal.pace.fuelPerDay, sim.pace.fuelPerDay, true],
    [`Dias de trabalho em ${HORIZON_DAYS} dias`, goal.workDaysHorizon, sim.workDaysHorizon, false, true],
    [`Líquido em ${HORIZON_DAYS} dias no ritmo atual`, goal.projectedNet30, sim.projectedNet30, false],
    ['Falta prevista nas contas', shortfall(goal), shortfall(sim), true],
  ];

  return (
    <section className="sim-card">
      <h3 className="form-title">🔮 E se...?</h3>
      <div className="sim-presets">
        <button className="btn ghost" onClick={() => setFuelPct('10')}>
          Gasolina +10%
        </button>
        <button className="btn ghost" onClick={() => setFuelPct('20')}>
          Gasolina +20%
        </button>
        <button className="btn ghost" onClick={() => setDaysOff((x) => (x.includes(0) ? x : [...x, 0]))}>
          Folgar domingo
        </button>
        <button
          className="btn ghost"
          onClick={() => {
            setFuelPct('0');
            setDaysOff(current);
          }}
        >
          Voltar ao atual
        </button>
      </div>
      <div className="row">
        <label>
          Combustível sobe (%)
          <input type="number" step="1" inputMode="decimal" value={fuelPct} onChange={(e) => setFuelPct(e.target.value)} />
        </label>
      </div>
      <div className="weekday-picks">
        {WEEKDAYS.map((name, d) => (
          <label key={d} className={daysOff.includes(d) ? 'on' : ''}>
            <input type="checkbox" checked={daysOff.includes(d)} onChange={() => toggle(d)} />
            {name}
          </label>
        ))}
        <span className="muted small">folgas na simulação</span>
      </div>
      {allOff ? (
        <p className="msg error">Deixe pelo menos um dia de trabalho.</p>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th></th>
              <th>Hoje</th>
              <th>Simulado</th>
              <th>Diferença</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, a, b, worseIfUp, isCount]) => {
              const diff = b - a;
              const bad = worseIfUp ? diff > 0.005 : diff < -0.005;
              return (
                <tr key={label}>
                  <td>{label}</td>
                  <td>{isCount ? a : fmt(a)}</td>
                  <td>{isCount ? b : fmt(b)}</td>
                  <td className={Math.abs(diff) < 0.005 ? '' : bad ? 'negative' : 'positive'}>
                    {isCount ? (diff ? `${diff > 0 ? '+' : ''}${diff}` : '—') : signed(diff)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <p className="muted small">
        A simulação usa os mesmos dados da meta (contas, saldo, ritmo dos últimos 30 dias) e muda só o combustível e as folgas. Nada é
        salvo.
      </p>
    </section>
  );
}

// ---------------------------------------------------------------
//  Etanol ou gasolina (consumo real)
// ---------------------------------------------------------------
function FuelChoice({ settings, onSaved, recentLogs, kmPerDay, workDays30 }) {
  const toast = useToast();
  const toForm = (s) => ({
    fuel_type: s.fuel_type || 'gasolina',
    price_gas: s.price_gas ? String(s.price_gas) : '',
    price_ethanol: s.price_ethanol ? String(s.price_ethanol) : '',
    kml_gas: s.kml_gas ? String(s.kml_gas) : '',
    kml_ethanol: s.kml_ethanol ? String(s.kml_ethanol) : '',
  });
  const [form, setForm] = useState(() => toForm(settings));
  const [busy, setBusy] = useState(false);
  useEffect(() => setForm(toForm(settings)), [settings]);
  const set = (f) => (e) => setForm((x) => ({ ...x, [f]: e.target.value }));

  const using = form.fuel_type;
  const priceUsing = toNum(using === 'etanol' ? form.price_ethanol : form.price_gas);
  const real = realConsumption(recentLogs, priceUsing);
  const kmPerMonth = kmPerDay * workDays30;
  const cmp = compareFuels({
    priceGas: toNum(form.price_gas),
    priceEthanol: toNum(form.price_ethanol),
    kmlGas: toNum(form.kml_gas),
    kmlEthanol: toNum(form.kml_ethanol),
    kmPerMonth,
  });

  const useReal = () => setForm((x) => ({ ...x, [using === 'etanol' ? 'kml_ethanol' : 'kml_gas']: num(real.kml, 1).replace(',', '.') }));

  const save = async () => {
    setBusy(true);
    try {
      const saved = await api.settings.save({
        ...settings,
        fuel_type: form.fuel_type,
        price_gas: toNum(form.price_gas),
        price_ethanol: toNum(form.price_ethanol),
        kml_gas: toNum(form.kml_gas),
        kml_ethanol: toNum(form.kml_ethanol),
      });
      onSaved(saved);
      toast('Preços e consumo salvos!', 'ok');
    } catch (err) {
      toast('Erro ao salvar: ' + err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="sim-card">
      <h3 className="form-title">⛽ Etanol ou gasolina?</h3>
      <p className="muted small">
        Pelo consumo real do <strong>seu</strong> carro: custo por km = preço do litro ÷ km por litro. Para medir: encha o tanque, zere o
        hodômetro, rode, encha de novo e divida os km pelos litros.
      </p>
      <div className="row">
        <label>
          Gasolina (R$/litro)
          <input type="number" step="0.01" min="0" inputMode="decimal" value={form.price_gas} onChange={set('price_gas')} />
        </label>
        <label>
          Consumo com gasolina (km/l)
          <input type="number" step="0.1" min="0" inputMode="decimal" value={form.kml_gas} onChange={set('kml_gas')} />
        </label>
      </div>
      <div className="row">
        <label>
          Etanol (R$/litro)
          <input type="number" step="0.01" min="0" inputMode="decimal" value={form.price_ethanol} onChange={set('price_ethanol')} />
        </label>
        <label>
          Consumo com etanol (km/l)
          <input type="number" step="0.1" min="0" inputMode="decimal" value={form.kml_ethanol} onChange={set('kml_ethanol')} />
        </label>
      </div>
      <div className="row">
        <label>
          Qual você usa hoje?
          <select value={form.fuel_type} onChange={set('fuel_type')}>
            <option value="gasolina">Gasolina</option>
            <option value="etanol">Etanol</option>
          </select>
        </label>
      </div>
      {real ? (
        <p className="small">
          Pelos seus registros dos últimos 30 dias ({num(real.km, 0)} km, {fmt(real.liters * priceUsing)} de combustível), com {using} a{' '}
          {fmt(priceUsing)}, seu carro fez cerca de <strong>{num(real.kml, 1)} km/l</strong>.{' '}
          <button type="button" className="btn ghost" onClick={useReal}>
            Usar esse consumo
          </button>
        </p>
      ) : (
        <p className="muted small">
          Informe o preço de {using} e lance km e combustível no registro do dia: o sistema calcula o seu consumo real.
        </p>
      )}

      {cmp ? (
        <div className="goal-alt">
          <strong>{cmp.best === 'etanol' ? 'Etanol compensa' : 'Gasolina compensa'}</strong>: {perKm(cmp.perKmGas)} com gasolina x{' '}
          {perKm(cmp.perKmEthanol)} com etanol. Economia de <strong>{fmt(cmp.savingPerMonth)}/mês</strong> ({num(kmPerMonth, 0)} km por mês).
          <br />
          Para o seu carro, o etanol compensa até <strong>{fmt(cmp.breakEvenEthanolPrice)}</strong> o litro ({num(cmp.breakEvenRatio * 100, 0)}%
          do preço da gasolina; a "regra dos 70%" é só uma média). Hoje a relação é {num(cmp.priceRatio * 100, 0)}%.
          {cmp.best !== using && (
            <>
              <br />
              Trocando para {cmp.best}, o combustível por dia cai cerca de {fmt(cmp.savingPerKm * kmPerDay)}, e a meta também.
            </>
          )}
        </div>
      ) : (
        <p className="muted small">Preencha os dois preços e os dois consumos para comparar.</p>
      )}
      <div className="actions">
        <button className="btn primary" disabled={busy} onClick={save}>
          Salvar preços e consumo
        </button>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------
//  Alugar ou financiar?
// ---------------------------------------------------------------
const RF_KEY = 'simulador-alugar-financiar';
function loadRF(settings) {
  const defaults = {
    rentPerWeek: '650',
    rentIncludesMaintenance: true,
    rentIncludesInsurance: true,
    carPrice: String(Number(settings.car_value) || 70000),
    downPayment: '15000',
    interestPct: '1.8',
    months: '48',
    insurancePerYear: '3000',
    ipvaPct: '4',
    depreciationPct: String(Number(settings.depreciation_pct) || 12),
    yieldPct: '0.9',
  };
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(RF_KEY) || '{}') };
  } catch {
    return defaults;
  }
}

function RentOrFinance({ settings, maintenancePerMonth, workDays30 }) {
  const [f, setF] = useState(() => loadRF(settings));
  useEffect(() => localStorage.setItem(RF_KEY, JSON.stringify(f)), [f]);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const r = rentVsFinance({
    rentPerWeek: toNum(f.rentPerWeek),
    rentIncludesMaintenance: f.rentIncludesMaintenance,
    rentIncludesInsurance: f.rentIncludesInsurance,
    carPrice: toNum(f.carPrice),
    downPayment: toNum(f.downPayment),
    interestPct: toNum(f.interestPct),
    months: toNum(f.months),
    insurancePerYear: toNum(f.insurancePerYear),
    ipvaPct: toNum(f.ipvaPct),
    depreciationPct: toNum(f.depreciationPct),
    yieldPct: toNum(f.yieldPct),
    maintenancePerMonth,
  });
  const perDayDiff = workDays30 ? r.difference / r.n / workDays30 : 0;
  const field = (k, label, step = '0.01') => (
    <label>
      {label}
      <input type="number" step={step} min="0" inputMode="decimal" value={f[k]} onChange={set(k)} />
    </label>
  );

  return (
    <section className="sim-card">
      <h3 className="form-title">🚗 Alugar ou financiar?</h3>
      <p className="muted small">Edite com os valores da sua proposta. A comparação é no mesmo prazo do financiamento.</p>
      <h4>Alugar</h4>
      <div className="row">
        {field('rentPerWeek', 'Aluguel por semana (R$)', '1')}
        <label className="check">
          <input type="checkbox" checked={f.rentIncludesMaintenance} onChange={set('rentIncludesMaintenance')} />
          inclui manutenção
        </label>
        <label className="check">
          <input type="checkbox" checked={f.rentIncludesInsurance} onChange={set('rentIncludesInsurance')} />
          inclui seguro
        </label>
      </div>
      <h4>Financiar</h4>
      <div className="row">
        {field('carPrice', 'Preço do carro (R$)', '100')}
        {field('downPayment', 'Entrada (R$)', '100')}
        {field('months', 'Prazo (meses)', '1')}
      </div>
      <div className="row">
        {field('interestPct', 'Juros (% ao mês)')}
        {field('insurancePerYear', 'Seguro por ano (R$)', '10')}
        {field('ipvaPct', 'IPVA (% do valor/ano)', '0.5')}
      </div>
      <div className="row">
        {field('depreciationPct', 'Desvalorização (% ao ano)', '0.5')}
        {field('yieldPct', 'Rendimento da entrada (% ao mês)', '0.1')}
      </div>
      <p className="muted small">
        Manutenção: {fmt(maintenancePerMonth)}/mês, pela sua reserva por km. "Rendimento da entrada" é quanto esse dinheiro renderia
        aplicado.
      </p>

      <table className="data-table">
        <thead>
          <tr>
            <th>Em {r.n} meses</th>
            <th>Alugar</th>
            <th>Financiar</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Parcela / aluguel por mês</td>
            <td>{fmt((toNum(f.rentPerWeek) * 52) / 12)}</td>
            <td>{fmt(r.parcela)}</td>
          </tr>
          <tr>
            <td>Sai do bolso por mês (com seguro, IPVA, manutenção)</td>
            <td>{fmt(r.rentPerMonth)}</td>
            <td>{fmt(r.financeCashPerMonth)}</td>
          </tr>
          <tr>
            <td>Entrada + o que ela deixaria de render</td>
            <td>—</td>
            <td>{fmt(toNum(f.downPayment) + r.opportunity)}</td>
          </tr>
          <tr>
            <td>Valor de revenda no fim (desconta do custo)</td>
            <td>—</td>
            <td className="positive">− {fmt(r.resale)}</td>
          </tr>
          <tr className="total">
            <td>Custo total</td>
            <td>{fmt(r.rentTotal)}</td>
            <td>{fmt(r.financeTotal)}</td>
          </tr>
          <tr className="total">
            <td>Custo real por mês</td>
            <td>{fmt(r.rentPerMonth)}</td>
            <td>{fmt(r.financePerMonth)}</td>
          </tr>
        </tbody>
      </table>
      <div className="goal-alt">
        <strong>{r.best === 'financiar' ? 'Financiar' : 'Alugar'} sai mais barato</strong>: {fmt(r.difference)} a menos em {r.n} meses (
        {fmt(r.difference / r.n)}/mês, cerca de {fmt(perDayDiff)} por dia de trabalho na meta).
        {r.best === 'financiar' && r.financeCashPerMonth > r.rentPerMonth && (
          <>
            {' '}
            Mas, durante o financiamento, sai {fmt(r.financeCashPerMonth - r.rentPerMonth)}/mês a mais do bolso: a vantagem só aparece
            quando você vende o carro.
          </>
        )}
      </div>
    </section>
  );
}

export default function SimulatorTab({ inputs, goal, driver }) {
  if (!goal)
    return <div className="goal-alt">O simulador usa a meta do mês atual. Volte para o mês atual para simular.</div>;
  const maintRate = maintenanceRatePerKm(driver.maintItems);
  const maintenancePerMonth = maintRate * goal.pace.kmPerDay * goal.workDaysHorizon;
  return (
    <>
      <WhatIf inputs={inputs} goal={goal} />
      <FuelChoice
        settings={driver.settings}
        onSaved={driver.setSettings}
        recentLogs={driver.recent.logs}
        kmPerDay={goal.pace.kmPerDay}
        workDays30={goal.workDaysHorizon}
      />
      <RentOrFinance settings={driver.settings} maintenancePerMonth={maintenancePerMonth} workDays30={goal.workDaysHorizon} />
    </>
  );
}
