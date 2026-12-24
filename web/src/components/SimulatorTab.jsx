import { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client.js';
import { fmt } from '../lib/format.js';
import { maintenanceRatePerKm } from '../lib/driver.js';
import { HORIZON_DAYS, computeDynamicGoal } from '../lib/uberGoal.js';
import { compareCharging, compareFuels, realConsumption, rentVsFinance } from '../lib/simulate.js';
import { useWords } from '../hooks/useAuth.jsx';
import { useToast } from '../hooks/useToast.jsx';
import DayPicks from '../ui/DayPicks.jsx';
import { Segmented } from '../ui/Field.jsx';

const num = (v, d = 2) => Number(v).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const perKm = (v) => `R$ ${num(v, 3)}/km`;
const signed = (v) => (Math.abs(v) < 0.005 ? 'igual' : `${v > 0 ? '+' : '−'} ${fmt(Math.abs(v))}`);
const toNum = (v) => Number(String(v).replace(',', '.')) || 0;

// ---------------------------------------------------------------
//  E se...? (gasolina ou recarga e folgas)
// ---------------------------------------------------------------
function WhatIf({ inputs, goal }) {
  const w = useWords();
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
    [`${w.fuel} por dia rodado`, goal.pace.fuelPerDay, sim.pace.fuelPerDay, true],
    [`Dias de trabalho em ${HORIZON_DAYS} dias`, goal.workDaysHorizon, sim.workDaysHorizon, false, true],
    [`Líquido em ${HORIZON_DAYS} dias no ritmo atual`, goal.projectedNet30, sim.projectedNet30, false],
    ['Falta prevista nas contas', shortfall(goal), shortfall(sim), true],
  ];

  return (
    <section className="tile sim">
      <h2 className="tile-title">E se...?</h2>
      <div className="sim-presets">
        <button type="button" className="btn soft" onClick={() => setFuelPct('10')}>
          {w.energy} +10%
        </button>
        <button type="button" className="btn soft" onClick={() => setFuelPct('20')}>
          {w.energy} +20%
        </button>
        <button type="button" className="btn soft" onClick={() => setDaysOff((x) => (x.includes(0) ? x : [...x, 0]))}>
          Folgar domingo
        </button>
        <button
          type="button"
          className="btn soft"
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
          {w.fuel} sobe (%)
          <input type="number" step="1" inputMode="decimal" value={fuelPct} onChange={(e) => setFuelPct(e.target.value)} />
        </label>
      </div>
      <p className="field-label">Folgas na simulação</p>
      <DayPicks label="Folgas na simulação" value={daysOff} onToggle={toggle} />
      {allOff ? (
        <p className="danger-text">Deixe pelo menos um dia de trabalho.</p>
      ) : (
        <dl className="rows compare">
          {rows.map(([label, a, b, worseIfUp, isCount]) => {
            const diff = b - a;
            const same = Math.abs(diff) < 0.005;
            const bad = worseIfUp ? diff > 0 : diff < 0;
            const show = (v) => (isCount ? v : fmt(v));
            return (
              <div key={label}>
                <dt>
                  {label}
                  <small>hoje {show(a)}</small>
                </dt>
                <dd>
                  {show(b)}
                  <small className={same ? '' : bad ? 'negative' : 'positive'}>
                    {same ? 'igual' : isCount ? `${diff > 0 ? '+' : '−'} ${Math.abs(diff)}` : signed(diff)}
                  </small>
                </dd>
              </div>
            );
          })}
        </dl>
      )}
      <p className="muted small">
        A simulação usa os mesmos dados da meta (contas, saldo, ritmo dos últimos 30 dias) e muda só {w.theFuel} e as folgas. Nada é
        salvo.
      </p>
    </section>
  );
}

// ---------------------------------------------------------------
//  Etanol ou gasolina (consumo real)
// ---------------------------------------------------------------
function FuelChoice({ settings, onSaved, recentLogs, kmPerDay, workDays30 }) {
  const w = useWords();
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
    <section className="tile sim">
      <h2 className="tile-title">Etanol ou gasolina?</h2>
      <p className="muted small">
        Pelo consumo real <strong>{w.ofVehicle}</strong>: custo por km = preço do litro ÷ km por litro. Para medir: encha o tanque, zere o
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
          {fmt(priceUsing)}, {w.yourVehicle} fez cerca de <strong>{num(real.kml, 1)} km/l</strong>.{' '}
          <button type="button" className="btn soft" onClick={useReal}>
            Usar esse consumo
          </button>
        </p>
      ) : (
        <p className="muted small">
          Informe o preço de {using} e lance km e combustível no registro do dia: o sistema calcula o seu consumo real.
        </p>
      )}

      {cmp ? (
        <div className="note">
          <strong>{cmp.best === 'etanol' ? 'Etanol compensa' : 'Gasolina compensa'}</strong>: {perKm(cmp.perKmGas)} com gasolina x{' '}
          {perKm(cmp.perKmEthanol)} com etanol. Economia de <strong>{fmt(cmp.savingPerMonth)}/mês</strong> ({num(kmPerMonth, 0)} km por mês).
          <br />
          Para {w.theVehicle}, o etanol compensa até <strong>{fmt(cmp.breakEvenEthanolPrice)}</strong> o litro ({num(cmp.breakEvenRatio * 100, 0)}%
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
//  Carregar em casa ou no eletroposto (carro ou moto elétrica)
// ---------------------------------------------------------------
const CHARGE_KEY = 'simulador-recarga';
function loadCharge() {
  const defaults = { home: '', station: '', kmPerKwh: '' };
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(CHARGE_KEY) || '{}') };
  } catch {
    return defaults;
  }
}

// ponytail: guardado só neste aparelho, como em "Alugar ou financiar"; vira coluna em driver_settings se a meta precisar disso
function ChargeChoice({ kmPerDay, workDays30 }) {
  const w = useWords();
  const [f, setF] = useState(loadCharge);
  useEffect(() => localStorage.setItem(CHARGE_KEY, JSON.stringify(f)), [f]);
  const field = (k, label, step) => (
    <label>
      {label}
      <input type="number" step={step} min="0" inputMode="decimal" value={f[k]} onChange={(e) => setF((x) => ({ ...x, [k]: e.target.value }))} />
    </label>
  );
  const cmp = compareCharging({ home: toNum(f.home), station: toNum(f.station), kmPerKwh: toNum(f.kmPerKwh), kmPerDay, days: workDays30 });

  return (
    <section className="tile sim">
      <h2 className="tile-title">Casa ou eletroposto?</h2>
      <p className="muted small">
        Custo por km = preço do kWh ÷ km por kWh. O preço de casa é o valor da conta de luz dividido pelos kWh dela. O consumo{' '}
        <strong>{w.ofVehicle}</strong> aparece no painel ou no manual.
      </p>
      <div className="row">
        {field('home', 'Em casa (R$/kWh)', '0.01')}
        {field('station', 'Eletroposto (R$/kWh)', '0.01')}
        {field('kmPerKwh', 'Consumo (km/kWh)', '0.1')}
      </div>
      {cmp ? (
        <div className="note">
          <strong>{cmp.best === 'casa' ? 'Carregar em casa' : 'O eletroposto'} sai mais barato</strong>: {perKm(cmp.perKmHome)} em casa x{' '}
          {perKm(cmp.perKmStation)} no eletroposto. Diferença de <strong>{fmt(cmp.savingPerMonth)}/mês</strong> ({num(kmPerDay * workDays30, 0)}{' '}
          km por mês).
          <br />
          Num dia de {num(kmPerDay, 0)} km, a recarga custa cerca de {fmt(cmp.perKmHome * kmPerDay)} em casa ou{' '}
          {fmt(cmp.perKmStation * kmPerDay)} no eletroposto.
        </div>
      ) : (
        <p className="muted small">Preencha os dois preços e o consumo para comparar.</p>
      )}
      <p className="muted small">
        É uma estimativa: parte da energia se perde na recarga. Carrega em casa? Lance esse valor no seu dia e cadastre a conta de luz sem a
        parte {w.ofVehicle}: assim a recarga entra no lucro e não conta duas vezes.
      </p>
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
  const w = useWords();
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
    <section className="tile sim">
      <h2 className="tile-title">Alugar ou financiar {w.theVehicle}?</h2>
      <p className="muted small">Edite com os valores da sua proposta. A comparação é no mesmo prazo do financiamento.</p>
      <h3>Alugar</h3>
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
      <h3>Financiar</h3>
      <div className="row">
        {field('carPrice', `Preço ${w.ofVehicle} (R$)`, '100')}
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

      <div className="table-scroll">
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
            <td>não tem</td>
            <td>{fmt(toNum(f.downPayment) + r.opportunity)}</td>
          </tr>
          <tr>
            <td>Valor de revenda no fim (desconta do custo)</td>
            <td>não tem</td>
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
      </div>
      <div className="note">
        <strong>{r.best === 'financiar' ? 'Financiar' : 'Alugar'} sai mais barato</strong>: {fmt(r.difference)} a menos em {r.n} meses (
        {fmt(r.difference / r.n)}/mês, cerca de {fmt(perDayDiff)} por dia de trabalho na meta).
        {r.best === 'financiar' && r.financeCashPerMonth > r.rentPerMonth && (
          <>
            {' '}
            Mas, durante o financiamento, sai {fmt(r.financeCashPerMonth - r.rentPerMonth)}/mês a mais do bolso: a vantagem só aparece
            quando você vende {w.theVehicle}.
          </>
        )}
      </div>
    </section>
  );
}

const toolsFor = (w) => [
  { value: 'ese', label: 'E se...?' },
  { value: 'combustivel', label: w.fuel },
  { value: 'veiculo', label: 'Alugar ou financiar' },
];

export default function SimulatorTab({ inputs, goal, driver }) {
  const w = useWords();
  const [tool, setTool] = useState('ese');
  const maintRate = maintenanceRatePerKm(driver.maintItems);
  const maintenancePerMonth = maintRate * goal.pace.kmPerDay * goal.workDaysHorizon;
  return (
    <>
      <Segmented label="Simulação" value={tool} onChange={setTool} options={toolsFor(w)} />
      {tool === 'ese' && <WhatIf inputs={inputs} goal={goal} />}
      {tool === 'combustivel' && w.electric && <ChargeChoice kmPerDay={goal.pace.kmPerDay} workDays30={goal.workDaysHorizon} />}
      {tool === 'combustivel' && !w.electric && (
        <FuelChoice
          settings={driver.settings}
          onSaved={driver.setSettings}
          recentLogs={driver.recent.logs.filter((l) => l.fuel_category !== 'Recarga')}
          kmPerDay={goal.pace.kmPerDay}
          workDays30={goal.workDaysHorizon}
        />
      )}
      {tool === 'veiculo' && <RentOrFinance settings={driver.settings} maintenancePerMonth={maintenancePerMonth} workDays30={goal.workDaysHorizon} />}
    </>
  );
}
