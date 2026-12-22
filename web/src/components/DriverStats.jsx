import { fmt } from '../lib/format.js';
import { driverStats, maintenanceRatePerKm } from '../lib/driver.js';
import { useWords } from '../hooks/useAuth.jsx';

const num = (v, digits = 0) => Number(v).toLocaleString('pt-BR', { maximumFractionDigits: digits });

/** Do faturamento ao lucro real: cada custo tira um pedaço da barra de cima. */
function ProfitFlow({ s, w, maintRate, prop }) {
  const costs = [
    { label: 'Combustível', value: s.fuel },
    { label: 'Reserva de manutenção', value: s.maintenanceReserve, hint: `${num(s.km)} km a R$ ${num(maintRate, 3)}/km` },
    { label: `Depreciação ${w.ofVehicle}`, value: s.depreciation, hint: prop },
    { label: 'Parcela, aluguel e seguro', value: s.vehicle, hint: s.vehicleFixed ? prop : 'categoria Veículo' },
  ];
  const share = (v) => (s.revenue > 0 ? Math.max(0, Math.min(100, (v / s.revenue) * 100)) : 0);
  let left = 100;
  return (
    <ul className="flow">
      <li>
        <span>Faturou {w.inApp}</span>
        <strong>{fmt(s.revenue)}</strong>
        {s.revenue > 0 && <i style={{ width: '100%' }} className="in" />}
      </li>
      {costs.map((c) => {
        const size = Math.min(share(c.value), left);
        left -= size;
        return (
          <li key={c.label}>
            <span>
              {c.label}
              {c.hint && <small>{c.hint}</small>}
            </span>
            <strong>{c.value > 0 ? `− ${fmt(c.value)}` : fmt(0)}</strong>
            {size > 0 && <i style={{ width: `${size}%`, marginLeft: `${left}%` }} className="out" />}
          </li>
        );
      })}
      <li className="total">
        <span>Lucro real</span>
        <strong className={s.profit < 0 ? 'negative' : 'positive'}>{fmt(s.profit)}</strong>
        {s.profit > 0 && <i style={{ width: `${left}%` }} className="profit" />}
      </li>
    </ul>
  );
}

// Lucro real e indicadores do período selecionado (os dias rodados ficam em Lançamentos)
export default function DriverStats({ logs, data, settings, maintItems, period, span }) {
  const w = useWords();
  const maintRate = maintenanceRatePerKm(maintItems);
  const s = driverStats({ logs, data, settings, maintRate, share: span.elapsedMonths });
  const days = `${span.days} ${span.days === 1 ? 'dia' : 'dias'}`;
  const prop = period.kind !== 'mes' ? `proporcional a ${days}` : span.hasToday ? `proporcional a ${span.days} de ${period.end.getDate()} dias` : '';
  const missing = [s.revenuePerKm == null && 'o km', s.revenuePerHour == null && 'as horas', s.emptyShare == null && `o km ${w.empty}`].filter(Boolean);
  const stat = (label, value, bad) =>
    value != null && (
      <div key={label}>
        <dt>{label}</dt>
        <dd className={bad ? 'negative' : ''}>{value}</dd>
      </div>
    );
  const money = (v) => (v == null ? null : fmt(v));

  return (
    <div className="duo">
      <section className="tile" aria-labelledby="lucro-real">
        <h2 id="lucro-real" className="tile-title">
          Do faturamento ao lucro
        </h2>
        <ProfitFlow s={s} w={w} maintRate={maintRate} prop={prop} />
        <p className="muted small">
          Reserva de manutenção: separou {fmt(s.maintenanceReserve)}, gastou {fmt(s.maintenanceSpent)}, saldo{' '}
          <strong className={s.maintenanceBalance < 0 ? 'negative' : ''}>{fmt(s.maintenanceBalance)}</strong>.
          {!maintItems.length && ` Cadastre os itens em Mais, ${w.myVehicle.toLowerCase()} e manutenção.`}
        </p>
      </section>
      <section className="tile" aria-labelledby="indicadores">
        <h2 id="indicadores" className="tile-title">
          Quanto rende
        </h2>
        <dl className="stats">
          {stat('Ganho por km', money(s.revenuePerKm))}
          {stat('Ganho por hora', money(s.revenuePerHour))}
          {stat('Custo por km', money(s.costPerKm))}
          {stat('Lucro por hora', money(s.profitPerHour), s.profitPerHour < 0)}
          {stat('Lucro por km', money(s.profitPerKm), s.profitPerKm < 0)}
          {stat(`Km ${w.empty}`, s.emptyShare == null ? null : `${num(s.emptyShare * 100)}%`, s.emptyShare > 0.4)}
        </dl>
        <p className="muted small">
          {logs.length > 0 && `${logs.length} ${logs.length === 1 ? 'dia rodado' : 'dias rodados'}, ${num(s.km)} km${s.hours ? ` e ${num(s.hours, 1)} horas` : ''}. `}
          {missing.length > 0 && `Lance ${missing.join(', ').replace(/, ([^,]*)$/, ' e $1')} do dia para ver todos os indicadores.`}
        </p>
      </section>
    </div>
  );
}
